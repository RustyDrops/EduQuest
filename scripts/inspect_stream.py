from pocket_tts import TTSModel
import torch

try:
    print("Loading model...")
    tts = TTSModel.load_model()
    # Use valid voice state
    state = tts.get_state_for_audio_prompt('marius')
    
    print("Testing stream...")
    # generate_audio_stream(model_state, text)
    stream = tts.generate_audio_stream(state, "This is a streaming test.")
    
    for i, chunk in enumerate(stream):
        print(f"Chunk {i}: Type={type(chunk)}")
        if isinstance(chunk, tuple):
             print(f"  Tuple: {[type(x) for x in chunk]}")
        break  # Just check first chunk
except Exception as e:
    print(f"Error: {e}")
