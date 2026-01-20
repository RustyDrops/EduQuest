import pocket_tts, inspect
print("--- pocket_tts DIR ---")
print(dir(pocket_tts))
print("--- pocket_tts.TTSModel INIT signature ---")
try:
    print(inspect.signature(pocket_tts.TTSModel.__init__))
except:
    print("Could not get signature")
