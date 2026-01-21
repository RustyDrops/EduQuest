from flask import Flask, request, send_file, jsonify
from flask_cors import CORS
from flask_socketio import SocketIO, emit, join_room, leave_room
import io
import torch
import soundfile as sf
import numpy as np
import time

# Initialize Flask
app = Flask(__name__)
CORS(app) # Allow cross-origin requests from the React App

# Initialize SocketIO (Async mode prefer 'eventlet', fallback to threading)
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='eventlet')

# --------------------------
# STATE MANAGEMENT
# --------------------------
# Store active students: { sid: { id, name, status, sentiment, topic, last_update } }
STUDENTS = {}
TEACHER_ROOM = 'teachers'

# --------------------------
# TTS LOGIC
# --------------------------

# Initialize TTS Model
print("Loading Kyutai PocketTTS Model... (This may take a moment)")
INIT_ERROR = None
try:
    from pocket_tts import TTSModel
    # Initialize model using the Factory method that handles weights
    # Note: 'load_model()' is the correct entry point, not the constructor
    print("⏳ Downloading/Loading PocketTTS weights...")
    tts = TTSModel.load_model() 
    print("✅ PocketTTS Model Loaded Successfully")
    HAS_TTS = True
except ImportError as e:
    INIT_ERROR = str(e)
    print(f"❌ PocketTTS Import Error: {e}")
    print("👉 Hint: Run 'pip install pocket-tts' and ensure you have C++ Build Tools installed if on Windows.")
    HAS_TTS = False
except Exception as e:
    INIT_ERROR = str(e)
    print(f"❌ Error loading model: {e}")
    HAS_TTS = False

# Global Voice State (Cached)
GLOBAL_VOICE_STATE = None

def get_voice_state():
    global GLOBAL_VOICE_STATE
    if GLOBAL_VOICE_STATE is not None:
        return GLOBAL_VOICE_STATE
        
    print("🎤 Initializing Voice State...")
    # Try presets first (available without HF login)
    # Reordered for Female voice preference (User Request)
    # 'alba' is female. 'marius' is male.
    presets = ['alba', 'fantine', 'cosette', 'eponine', 'azelma', 'marius', 'javert', 'jean']
    
    for p in presets:
        try:
            print(f"   Trying preset '{p}'...")
            GLOBAL_VOICE_STATE = tts.get_state_for_audio_prompt(p)
            print(f"✅ Voice '{p}' loaded successfully.")
            return GLOBAL_VOICE_STATE
        except Exception as e:
            pass # Try next
            
    print("⚠️ Presets failed (likely need HF login or weights). Using generic silence conditioning.")
    try:
        # Fallback: Condition on 3 seconds of silence
        dummy_audio = torch.zeros(1, 24000 * 3)
        GLOBAL_VOICE_STATE = tts.get_state_for_audio_prompt(dummy_audio)
        print("✅ Generic Voice loaded via silence conditioning.")
        return GLOBAL_VOICE_STATE
    except Exception as e:
        print(f"❌ CRITICAL: Could not check voice state: {e}")
        return None

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        "status": "ok", 
        "engine": "pocket-tts", 
        "loaded": HAS_TTS, 
        "error": INIT_ERROR,
        "students_online": len(STUDENTS)
    })

@app.route('/speak', methods=['POST'])
def speak():
    data = request.json
    text = data.get('text', '')
    
    if not text:
        return jsonify({"error": "No text provided"}), 400

    print(f"🗣️ Speaking: {text[:50]}...")

    if not HAS_TTS:
        print(f"⚠️ FAIL: TTS Engine not loaded. Cause: {INIT_ERROR}")
        return jsonify({"error": f"TTS Engine failed to load: {INIT_ERROR}"}), 503

    try:
        # Get cached voice state
        voice_state = get_voice_state()
        if voice_state is None:
             return jsonify({"error": "Could not initialize voice state"}), 500

        # Usage: generate_audio(model_state, text)
        print(f"   ... Generating for: '{text[:20]}...'")
        
        # Pass the initialized state
        audio_out = tts.generate_audio(voice_state, text) 
        
        # Handle return types
        sample_rate = 24000 # Default fallback
        if hasattr(tts, 'sample_rate'):
             sample_rate = tts.sample_rate

        # Handle tuple return (audio, sr) vs single tensor
        if isinstance(audio_out, tuple):
            audio_tensor, sr = audio_out
            sample_rate = sr
        else:
            audio_tensor = audio_out
        
        # Convert Torch Tensor to Numpy
        if hasattr(audio_tensor, 'cpu'):
            audio_data = audio_tensor.detach().cpu().numpy()
        elif isinstance(audio_tensor, np.ndarray):
            audio_data = audio_tensor
        else:
             # Fallback if it's a list or other
            audio_data = np.array(audio_tensor)
            
        # Ensure 1D or 2D for soundfile
        if audio_data.ndim > 2:
            audio_data = audio_data.squeeze()
        
        # Save to buffer
        buffer = io.BytesIO()
        sf.write(buffer, audio_data, sample_rate, format='WAV')
        buffer.seek(0)

        return send_file(
            buffer,
            mimetype='audio/wav',
            as_attachment=False,
            download_name='speech.wav'
        )

    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"Generation Error: {e}, Type: {type(e)}")
        return jsonify({"error": str(e)}), 500

@app.route('/stream', methods=['POST'])
def stream_audio():
    data = request.json
    text = data.get('text', '')
    
    if not text:
        return jsonify({"error": "No text provided"}), 400

    print(f"🌊 Streaming: {text[:50]}...")

    if not HAS_TTS:
        return jsonify({"error": f"TTS Engine not loaded: {INIT_ERROR}"}), 503

    def generate_chunks():
        try:
            # Get cached voice state
            voice_state = get_voice_state()
            if voice_state is None:
                yield b''
                return

            # Stream generation
            stream = tts.generate_audio_stream(voice_state, text)
            
            for i, chunk in enumerate(stream):
                # Convert chunk to numpy
                if chunk is None: continue
                
                audio_data = chunk.detach().cpu().numpy()
                
                # Flatten
                audio_data = audio_data.flatten()
                
                # Convert Float32 (-1.0 to 1.0) to Int16 PCM
                # Clamp to avoid wrap-around distortion
                audio_data = np.clip(audio_data, -1.0, 1.0)
                pcm_data = (audio_data * 32767).astype(np.int16)
                
                # Yield raw bytes
                yield pcm_data.tobytes()
                
        except Exception as e:
            print(f"Stream Error: {e}")
            return

    return app.response_class(generate_chunks(), mimetype='application/octet-stream')

# --------------------------
# SOCKET.IO HANDLERS
# --------------------------

@socketio.on('connect')
def handle_connect():
    print(f"🔌 Client connected: {request.sid}")

@socketio.on('disconnect')
def handle_disconnect():
    sid = request.sid
    if sid in STUDENTS:
        print(f"❌ Student Disconnected: {STUDENTS[sid].get('name', 'Unknown')}")
        del STUDENTS[sid]
        # Notify teachers
        emit('student_update', list(STUDENTS.values()), to=TEACHER_ROOM)
    else:
        print(f"🔌 Client disconnected: {sid}")

@socketio.on('join_teacher')
def handle_teacher_join():
    print(f"👩‍🏫 Teacher joined: {request.sid}")
    join_room(TEACHER_ROOM)
    # Send current list
    emit('student_update', list(STUDENTS.values()), to=TEACHER_ROOM)

@socketio.on('student_pulse')
def handle_pulse(data):
    # data: { id, name, status, sentiment, topic }
    sid = request.sid
    if sid not in STUDENTS:
        # New student
        print(f"✨ New Student Detected: {data.get('name')}")
    
    # Update state
    # Preserve start_time if exists, else set current time
    existing = STUDENTS.get(sid, {})
    start_time = existing.get('start_time', time.time())
    
    STUDENTS[sid] = {
        **data,
        'sid': sid,
        'last_update': time.time(),
        'start_time': start_time
    }
    
    # Broadcast to teachers immediately (or throttle in prod)
    emit('student_update', list(STUDENTS.values()), to=TEACHER_ROOM)

@socketio.on('call_request')
def handle_call_request(data):
    # Teacher -> Student
    # data: { targetStudentId }
    target_sid = None
    for sid, s in STUDENTS.items():
        if s['id'] == data['targetStudentId']:
            target_sid = sid
            break
    
    if target_sid:
        print(f"📞 Call Request: Teacher -> {STUDENTS[target_sid]['name']}")
        emit('incoming_call', {'from': 'Teacher'}, to=target_sid)
    else:
        print(f"⚠️ Call Failed: Student {data['targetStudentId']} not found")

@socketio.on('call_response')
def handle_call_response(data):
    # Student -> Teacher (Accept/Deny)
    # data: { accepted: bool }
    sid = request.sid
    student = STUDENTS.get(sid)
    if student:
        print(f"📞 Call Response from {student['name']}: {data['accepted']}")
        # Notify teachers
        emit('call_status', {
            'studentId': student['id'], 
            'accepted': data['accepted']
        }, to=TEACHER_ROOM)

@socketio.on('chat_message')
def handle_chat_message(data):
    # Can flow both ways
    # data: { to: 'teacher' | studentId, text: str, from: str }
    
    if data.get('to') == 'teacher':
        # Student -> Teacher
        emit('chat_message', {
            'fromId': STUDENTS.get(request.sid, {}).get('id'),
            'fromName': STUDENTS.get(request.sid, {}).get('name'),
            'text': data['text'],
            'timestamp': time.time()
        }, to=TEACHER_ROOM)
        
    else:
        # Teacher -> Student
        target_id = data.get('to')
        target_sid = None
        for sid, s in STUDENTS.items():
            if s['id'] == target_id:
                target_sid = sid
                break
        
        if target_sid:
            emit('chat_message', {
                'from': 'Teacher',
                'text': data['text'],
                'timestamp': time.time()
            }, to=target_sid)

@socketio.on('end_chat')
def handle_end_chat(data):
    # Teacher -> Student
    target_id = data.get('studentId')
    target_sid = None
    for sid, s in STUDENTS.items():
        if s['id'] == target_id:
            target_sid = sid
            break
            
    if target_sid:
        print(f"📞 Chat Ended by Teacher for {STUDENTS[target_sid]['name']}")
        emit('chat_ended', {}, to=target_sid)

if __name__ == '__main__':
    print("🚀 EduQuest Real-Time Server (TTS + SocketIO) running on http://localhost:5050")
    # socketio.run wraps app.run
    socketio.run(app, host='0.0.0.0', port=5050, debug=False)
