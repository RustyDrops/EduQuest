from pocket_tts import TTSModel
import torch
import os

print("--- Testing Voice Initialization ---")
try:
    tts = TTSModel.load_model()
    print("Model loaded.")
except Exception as e:
    print(f"Model load failed: {e}")
    exit(1)

candidates = [
    "pocket_voice", 
    "kyutai/pocket_voice",
    "default", 
    "en_US",
    "voice"
]

# Check if we can create a dummy wav?
# Or just try strings.

for c in candidates:
    print(f"Trying '{c}'...")
    try:
        state = tts.get_state_for_audio_prompt(c)
        print(f"SUCCESS with '{c}'! Keys: {len(state)}")
        exit(0)
    except Exception as e:
        print(f"Failed '{c}': {e}")

print("Trying dummy audio tensor (3s silence)...")
# Maybe we can condition on silence?
try:
    dummy_audio = torch.zeros(1, 24000 * 3) # 3 seconds silence
    state = tts.get_state_for_audio_prompt(dummy_audio)
    print("SUCCESS with Dummy Silence Tensor!")
except Exception as e:
    print(f"Failed dummy tensor: {e}")
