import pocket_tts, inspect
try:
    print("--- get_state_for_audio_prompt signature ---")
    print(inspect.signature(pocket_tts.TTSModel.get_state_for_audio_prompt))
except Exception as e:
    print(f"Error: {e}")
