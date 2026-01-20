import pocket_tts, inspect
print("--- TTSModel Attributes ---")
print([m for m in dir(pocket_tts.TTSModel) if not m.startswith('__')])
