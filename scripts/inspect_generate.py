import pocket_tts, inspect
try:
    print("--- generate_audio signature ---")
    print(inspect.signature(pocket_tts.TTSModel.generate_audio))
except Exception as e:
    print(f"Error: {e}")

try:
    print("--- forward signature ---")
    print(inspect.signature(pocket_tts.TTSModel.forward))
except Exception as e:
    print(f"Error: {e}")
