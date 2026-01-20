import pocket_tts
print("Methods on TTSModel:")
print([x for x in dir(pocket_tts.TTSModel) if not x.startswith('_')])
