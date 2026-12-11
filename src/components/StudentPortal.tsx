import React, { useState, useEffect, useRef } from 'react';
import { Send, MapPin, User, Palette, Lock, Sparkles, Volume2, VolumeX, Award, ArrowLeft, ShieldCheck, ChevronDown, Play, Mic, X, Loader2, AlertCircle, Phone, PhoneOff, MessageSquare } from 'lucide-react';
import Modal from './Modal';
import { AVATAR_OPTIONS, ENVIRONMENT_OPTIONS, STYLE_OPTIONS, INITIAL_BADGES, MOCK_LESSON_MANIFEST, MOCK_STUDENTS } from '../constants';
import { StudentState, AdventureConfig, LessonManifest, ChatMessage, Badge, OptionItem, Sentiment } from '../types';
import { streamChatWithSocraticAI, generateAdventureImage, generateAdventureIntro, speakText, initializeAudio, stopAudio } from '../services/geminiService';
import { GeminiLiveService } from '../services/geminiLiveService';
import { socketService } from '../services/socketService';

interface StudentPortalProps {
  isUnlocked: boolean;
  lessonManifest: LessonManifest | null;
  onBack: () => void;
}

// Add Web Speech API type definition
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

// Extracted and Memoized component
const MessageBubble = React.memo(({ text }: { text: string }) => {
  // Handles **bold** and *bold*
  const parts = text.split(/(\*\*.*?\*\*|\*[^*]+?\*)/g);
  return (
    <div className="leading-relaxed whitespace-pre-wrap">
      {parts.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={index} className="font-bold text-purple-300">{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return <strong key={index} className="font-bold text-purple-300">{part.slice(1, -1)}</strong>;
        }
        return part;
      })}
    </div>
  );
});

const StudentPortal: React.FC<StudentPortalProps> = ({ isUnlocked, lessonManifest, onBack }) => {
  const [currentState, setCurrentState] = useState<StudentState>(StudentState.SETUP);
  const [config, setConfig] = useState<AdventureConfig>({ characterType: '', environment: '', visualStyle: '' });

  // Setup selections
  const [selectedAvatar, setSelectedAvatar] = useState<OptionItem>(AVATAR_OPTIONS[0]);
  const [selectedEnv, setSelectedEnv] = useState<OptionItem>(ENVIRONMENT_OPTIONS[0]);
  const [selectedStyle, setSelectedStyle] = useState<OptionItem>(STYLE_OPTIONS[0]);

  // Adventure State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isImageLoading, setIsImageLoading] = useState(false); // New state for image loading animation
  const [isListening, setIsListening] = useState(false);
  const [currentImage, setCurrentImage] = useState<string>(selectedEnv.image || '');
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [badges, setBadges] = useState<Badge[]>(INITIAL_BADGES);
  const [showSRModal, setShowSRModal] = useState(false);

  // Real-Time / Live Chat State
  const [isIncomingCall, setIsIncomingCall] = useState(false);
  const [isLiveChatActive, setIsLiveChatActive] = useState(false);
  const [currentSentiment, setCurrentSentiment] = useState<Sentiment>('engaged');
  // We use a predefined student ID for the socket (mocked here, but would be auth-based)
  // We use the selected student identity for the socket
  const [myStudentId, setMyStudentId] = useState(MOCK_STUDENTS[0].id); // Default to Alex, but allow change


  // Badge/Reward State
  const [newBadge, setNewBadge] = useState<Badge | null>(null);

  // Dev / Prototype State
  const [isDevMenuOpen, setIsDevMenuOpen] = useState(false);
  // Default to MOCK only if nothing passed in props
  const [localManifest, setLocalManifest] = useState<LessonManifest | null>(lessonManifest);

  // Pre-loaded image state
  const [preloadedImage, setPreloadedImage] = useState<string | null>(null);

  // Toast state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  // We need a ref to access the latest handleSendMessage logic inside the speech callback
  // Initialized with null to satisfy TypeScript requirement for argument
  const handleSendMessageRef = useRef<((text?: string) => Promise<void>) | null>(null);
  const liveClientRef = useRef<GeminiLiveService | null>(null);

  useEffect(() => {
    handleSendMessageRef.current = handleSendMessage;
  });

  // Auto-focus Input whenever loading finishes
  useEffect(() => {
    if (!isLoading && currentState === StudentState.ADVENTURE) {
      // Small timeout to allow DOM updates (e.g. disabled attribute removal)
      setTimeout(() => {
        inputRef.current?.focus();
      }, 10);
    }
  }, [isLoading, currentState]);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false; // Stop after one sentence
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setIsListening(false);
        // Auto-send when speaking stops
        if (handleSendMessageRef.current) {
          handleSendMessageRef.current(transcript);
        }
      };

      recognition.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    // Priority: Props Manifest > Existing Local > Mock
    if (lessonManifest) {
      setLocalManifest(lessonManifest);
    }
  }, [lessonManifest]);

  // SOCKET.IO INTEGRATION
  useEffect(() => {
    socketService.connect();

    // Setup Listeners
    socketService.onIncomingCall((data) => {
      setIsIncomingCall(true);
      // Optional: Play ringtone
    });

    socketService.onChatMessage((msg) => {
      // Teacher Message
      // Add to main chat history
      const newMsg: ChatMessage = {
        role: 'model', // Use 'model' role for styling (or add a new 'teacher' role supported by UI)
        text: `**${msg.from}:** ${msg.text}`, // Prefix with sender name
        timestamp: Date.now()
      };
      setMessages(prev => {
        // DEDUPLICATION: Check if the exact same message was just added (within last 2 seconds)
        // This handles potential double-firing of effect or server echoes
        const lastMsg = prev[prev.length - 1];
        if (lastMsg &&
          lastMsg.text === newMsg.text &&
          (newMsg.timestamp - lastMsg.timestamp) < 2000) {
          return prev;
        }
        return [...prev, newMsg];
      });
      speakText(msg.text); // Optional: Read it out

      // TRIGGER INTERVENTION: Pause AI when teacher speaks
      setIsLiveChatActive(true);
      // Also stop any current AI speech
      stopAudio();
    });

    socketService.onChatEnded(() => {
      setIsLiveChatActive(false);
      setToastMessage("Teacher ended the chat session.");

      // Find the last AI narrative message (filtered out teacher messages)
      setMessages(prev => {
        // Look backwards for a model message that ISN'T from the teacher
        // Teacher messages start with "**Teacher:**" or "**[Name]:**"
        const lastNarrative = [...prev].reverse().find(m =>
          m.role === 'model' && !m.text.startsWith('**')
        );

        const resumeText = lastNarrative
          ? `*The connection closes. Your AI Guide returns...*\n\n${lastNarrative.text}`
          : "*The connection closes. Your AI Guide returns.* Ready to continue the adventure?";

        return [...prev, {
          role: 'model',
          text: resumeText,
          timestamp: Date.now()
        }];
      });

      // SPEAK REPETITION
      // We need to fetch the last narrative again to speak it, but state update is async.
      // So we recalculate it quickly or just wait. 
      // Better: we did the calc inside the setter. Let's doing it outside for the speak action.
      // Wait a tick for state or just grab from prev via a helper if needed.
      // Actually, we can just speak the generic resume trigger + the last known model message from 'messages' ref if we had one, 
      // but 'messages' in this scope is stale closure.
      // We will perform the lookup safely.
      setTimeout(() => {
        // This is a bit hacky due to closure, but acceptable for now without refactoring the whole effect.
        // Ideally we speak what we just added.
        speakText("The connection closes. Resuming adventure.");
      }, 500);
    });

    // Resume Audio Context if needed
    // Resume Audio Context if needed
    initializeAudio();

    // Cleanup
    return () => {
      socketService.disconnect();
    };
  }, []);

  // PULSE EMITTER (Heartbeat)
  useEffect(() => {
    const interval = setInterval(() => {
      if (currentState === StudentState.ADVENTURE) {
        const realStudent = MOCK_STUDENTS.find(s => s.id === myStudentId);
        socketService.emitPulse({
          id: myStudentId,
          name: realStudent ? realStudent.name : (config.characterType || 'Student'),
          status: 'active',
          sentiment: currentSentiment, // Hooked up real sentiment from AI response
          topic: localManifest?.topic || 'Unknown'
        });
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [currentState, config, localManifest, myStudentId, currentSentiment]);

  const handleAcceptCall = () => {
    setIsIncomingCall(false);
    setIsLiveChatActive(true);
    socketService.respondToCall(true);

    setMessages(prev => [...prev, {
      role: 'model',
      text: "*Incoming Transmission from Teacher...*",
      timestamp: Date.now()
    }]);
  };

  const handleDenyCall = () => {
    setIsIncomingCall(false);
    socketService.respondToCall(false);
  };

  useEffect(() => {
    // If we are waiting and it gets unlocked, move to adventure
    if (currentState === StudentState.WAITING && isUnlocked && localManifest) {
      startAdventure();
    }
  }, [isUnlocked, currentState, localManifest]);

  // Handle Gemini TTS
  // Removed global useEffect for TTS to support streaming audio instead
  // Audio is now handled directly in the stream handler

  const toggleMic = async () => {
    if (lessonManifest?.useLiveMode) {
      // Toggle Live Connection
      if (isListening) {
        liveClientRef.current?.disconnect();
        setIsListening(false);
        setToastMessage("Live Connection Paused");
      } else {
        initializeAudio();
        // Live Mode Start
        if (!liveClientRef.current) {
          const apiKey = process.env.API_KEY || import.meta.env.VITE_GEMINI_API_KEY || '';
          if (!apiKey) {
            setToastMessage("API Key Missing for Live Mode");
            return;
          }
          const client = new GeminiLiveService(apiKey, `You are the Dungeon Master for a student named ${config.characterType}. The topic is ${localManifest?.topic}. Guide them. 
          CRITICAL INSTRUCTION: Analyze the student's voice/text input for engagement.
          - If they are short/sharp ("Ok", "No", "Whatever"), mark as [SENTIMENT: frustrated] or [SENTIMENT: bored].
          - If they are stumbling, mark [SENTIMENT: confused].
          - If enthusiastic, mark [SENTIMENT: excited].
          At the start of EVERY text response, output the tag [SENTIMENT: <state>] (this will be hidden from audio but used for the dashboard).
          At the start of EVERY text response, output the tag [SENTIMENT: <state>] (this will be hidden from audio but used for the dashboard).
          
          CRITICAL: KEEP RESPONSES EXTREMELY SHORT (1-2 sentences max). This is a spoken conversation. Do not monologue.
          CRITICAL: DO NOT SPEAK THE [SENTIMENT] TAG or the JSON State. They are for the system only. Speak ONLY the narrative response.`);

          client.on('connected', () => {
            setToastMessage("Connected to Gemini 2.5 Live!");
            setIsListening(true);
            client.startAudioInput();
          });

          client.on('text_delta', (text) => {
            // Creating a streaming message effect for the live captions
            setMessages(prev => {
              const last = prev[prev.length - 1];
              if (last && last.role === 'model' && Date.now() - last.timestamp < 2000) {
                // Append to recent message
                const newMsgs = [...prev];
                newMsgs[newMsgs.length - 1].text += text;
                return newMsgs;
              } else {
                // New chunk
                return [...prev, { role: 'model', text: text, timestamp: Date.now() }];
              }
            });
          });

          client.on('error', (err) => {
            console.error("Live Error", err);
            setToastMessage("Live Protocol Error");
            setIsListening(false);
          });

          liveClientRef.current = client;
          client.connect();
        } else {
          liveClientRef.current.connect(); // Reconnect
        }
      }
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      // Ensure audio context is ready on user interaction (mic click)
      initializeAudio();
      stopAudio(); // Stop any currently playing audio so they can speak

      if (recognitionRef.current) {
        setInputValue(''); // Reset input for clean dictation
        recognitionRef.current.start();
        setIsListening(true);
      } else {
        setShowSRModal(true);
      }
    }
  };

  const handleFinishSetup = () => {
    // Initialize Audio Context on user gesture to ensure autoplay works later
    initializeAudio();

    setConfig({
      characterType: selectedAvatar.label,
      environment: selectedEnv.label,
      visualStyle: selectedStyle.label
    });

    // Always transition to WAITING state, even if manifest is missing (Student will see "Waiting" screen)
    setCurrentState(StudentState.WAITING);

    // Start Pre-loading the image NOW. 
    // This is the "Establishing Shot" (first image), so we might allow text (noText=false).
    if (localManifest) {
      generateAdventureImage(
        `Establishing shot of ${selectedEnv.label} with a ${selectedAvatar.label} looking at ${localManifest.topic}`,
        selectedStyle.label,
        false // Allow text for the intro poster-style image
      ).then(img => {
        if (img) setPreloadedImage(img);
      });
    }
  };

  const handleDevUnlock = () => {
    setIsDevMenuOpen(false);
    if (localManifest) {
      initializeAudio(); // Ensure audio is ready if dev unlock is used
      startAdventure(localManifest);
    } else {
      setToastMessage("No lesson manifest is available to unlock.");
    }
  };

  const startAdventure = async (overrideManifest?: LessonManifest) => {
    const manifestToUse = overrideManifest || localManifest;
    if (!manifestToUse) return;

    setCurrentState(StudentState.ADVENTURE);

    // Initial message is generated by the AI
    let initialNarrative = "";

    // Live Mode Bypass REMOVED - User requested text generation
    /*
    if (manifestToUse.useLiveMode) {
      setMessages([{
        role: 'model',
        text: "Gemini 2.5 Live Mode (Audio Only). Click the microphone to connect.",
        timestamp: Date.now()
      }]);
  
      // Load environment image immediately
      if (preloadedImage) {
        setCurrentImage(preloadedImage);
        setPreloadedImage(null);
      } else {
        setCurrentImage(selectedEnv.image);
      }
      return;
    }
    */

    try {
      // Show a temporary loading state in the chat while we generate the custom intro
      setMessages([{ role: 'model', text: "Entering the dimension...", timestamp: Date.now() }]);

      initialNarrative = await generateAdventureIntro(
        {
          characterType: selectedAvatar.label,
          environment: selectedEnv.label,
          visualStyle: selectedStyle.label
        },
        manifestToUse,
        selectedAvatar.label // Or use a real student name if available
      );
    } catch (e) {
      console.error("Failed to generate intro", e);
      // Fallback
      initialNarrative = `Welcome, ${selectedAvatar.label}! You find yourself in the ${selectedEnv.label}. Your quest: ${manifestToUse.topic}. Begin!`;
    }

    // Speak the intro immediately
    speakText(initialNarrative);

    // Replace the loading message with the real one
    setMessages([
      { role: 'model', text: initialNarrative, timestamp: Date.now() }
    ]);

    // Use preloaded image if available, otherwise fetch
    // Use preloaded image if available, otherwise fetch
    if (preloadedImage) {
      setCurrentImage(preloadedImage);
      // Clear preload
      setPreloadedImage(null);
    } else {
      // Preload missed/wasn't ready? Generate now.
      setIsImageLoading(true);
      const img = await generateAdventureImage(
        `Establishing shot of ${selectedEnv.label} with a ${selectedAvatar.label} looking at ${manifestToUse.topic}`,
        selectedStyle.label,
        false // Allow text for first image
      );
      if (img) setCurrentImage(img);
      else {
        // Use the static environment image only as fallback when generation produced no image
        setCurrentImage(selectedEnv.image);
      }
      setIsImageLoading(false);
    }
  };

  // Helper to ensure TTS segments play in order
  const speakQueueRef = useRef<Promise<void>>(Promise.resolve());
  const queueSpeakText = (text: string) => {
    if (!isAudioEnabled) return; // Mute check
    speakQueueRef.current = speakQueueRef.current.then(async () => {
      await speakText(text);
    });
  };

  // Modified to accept manual text for auto-send functionality
  const handleSendMessage = async (manualText?: string) => {
    const textToSend = typeof manualText === 'string' ? manualText : inputValue;
    const currentStudent = MOCK_STUDENTS.find(s => s.id === myStudentId) || MOCK_STUDENTS[0];
    const studentProfile = { name: currentStudent.name, score: currentStudent.learningScore };

    if (!textToSend.trim() || !localManifest) return;

    // STOP AUDIO immediately on interaction
    stopAudio();
    // Reset the queue chain
    speakQueueRef.current = Promise.resolve();

    // Ensure audio context is valid on send
    initializeAudio();

    const userMsg = { role: 'user', text: textToSend, timestamp: Date.now() } as ChatMessage;
    // Optimistically add user message
    setMessages(prev => [...prev, userMsg]);

    // --- LIVE CHAT INTERCEPT (Teacher Intervention) ---
    if (isLiveChatActive) {
      // Send to Teacher via Socket
      socketService.sendChatMessage('teacher', textToSend);
      setInputValue(''); // Clear input box
      setIsLoading(false); // Stop loading spinner immediately
      return;
    }

    // Create a placeholder model message ONLY if we are processing with AI
    const modelMsgId = Date.now();
    const modelMsg = { role: 'model', text: '', timestamp: modelMsgId } as ChatMessage;
    setMessages(prev => [...prev, modelMsg]);

    setInputValue(''); // Clear input box
    setIsLoading(true);

    // Construct history from current messages
    // Note: We DO NOT add the current 'textToSend' here, because it is passed as the 'message' argument
    // to sendMessageStream, which adds it to the session automatically.

    // Intercept check removed from here (moved up)
    // ---------------------------

    const currentHistory = messages.map(m => ({
      role: m.role,
      parts: [{ text: m.text }]
    }));

    let accumulatedText = "";
    let sentenceBuffer = "";
    let scanIndex = 0;
    let bracketDepth = 0;

    const rawResponse = await streamChatWithSocraticAI(
      currentHistory, // Send full history including latest
      textToSend,
      config,
      localManifest,

      (chunk) => {
        accumulatedText += chunk;
        sentenceBuffer += chunk;

        // Update the UI incrementally
        setMessages(prev => {
          const newMessages = [...prev];
          const lastIdx = newMessages.length - 1;
          if (newMessages[lastIdx].role === 'model') {
            // HACK: Hide the JSON block from the UI until formatted? 
            // For now we show it all, but we MUST NOT speak it.
            let displayText = accumulatedText;
            // Stop at start of JSON block
            if (displayText.includes('```json')) {
              displayText = displayText.split('```json')[0];
            }
            // Strip Sentiment Tags (Partial or Full)
            displayText = displayText.replace(/\[SENTIMENT:.*?\]/gi, '');
            // Strip Adventure Complete Tag
            displayText = displayText.replace(/\[ADVENTURE_COMPLETE\]/gi, '');

            newMessages[lastIdx].text = displayText;
          }
          return newMessages;
        });

        // AUDIO SUPPRESSION FOR JSON
        // If we have hit the start of the JSON block, STOP queuing audio.
        if (accumulatedText.includes('```json')) {
          return; // Stop processing chunks for audio
        }

        // SAFETY BREAK: Prevent infinite loops
        if (accumulatedText.length > 4000) {
          // We can't easily "cancel" the stream from inside the callback without a control signal,
          // but we can stop processing and maybe throw/return to break the loop in the service if we refactored.
          // For now, we just stop parsing to save UI.
          // Ideally, streamChatWithSocraticAI should return an abort controller.
          return;
        }

        // Optimized parser loop
        let i = scanIndex;
        while (i < sentenceBuffer.length) {
          const char = sentenceBuffer[i];
          if (char === '[') {
            bracketDepth++;
          } else if (char === ']') {
            bracketDepth = Math.max(0, bracketDepth - 1);
          }

          if (bracketDepth === 0 && /\n/.test(char)) {
            if (i + 1 < sentenceBuffer.length) {
              if (/\s/.test(sentenceBuffer[i + 1])) {
                const sentence = sentenceBuffer.substring(0, i + 1);
                queueSpeakText(sentence);

                sentenceBuffer = sentenceBuffer.substring(i + 1);
                i = -1; // Reset loop
                scanIndex = 0;
                bracketDepth = 0;
              }
            } else {
              // End of buffer, but found terminator. Wait for next chunk to confirm space.
              break;
            }
          }
          i++;
        }

        // Save scan position for next chunk
        scanIndex = i;
      },
      studentProfile,
      (sentiment) => {
        // Handle Sentiment Change
        console.log("Detected Sentiment:", sentiment);
        setCurrentSentiment(sentiment as Sentiment); // Update local state for heartbeat
      }
    );

    // Process any remaining text in buffer for audio
    if (sentenceBuffer.trim()) {
      queueSpeakText(sentenceBuffer);
    }

    let responseText = rawResponse;
    // Check for victory trigger
    const questComplete = rawResponse.includes('[ADVENTURE_COMPLETE]');

    // LOGIC FIX: Do not trigger handleQuestComplete here. 
    // We will do it only once at the end of the block to prevent duplicates.
    // if (questComplete) { handleQuestComplete(); }

    // Improved Regex: Case insensitive, handles various spacings, and multi-line match
    const visualCueRegex = /\[VISUAL[_\s]?CUE\s*:[\s\S]*?\]/gi;

    // Extract prompt if exists for image generation
    const match = visualCueRegex.exec(rawResponse);
    if (match) {
      // Strip the tag parts to get just the description
      const fullTag = match[0];
      // Remove the opening tag part and the closing bracket
      const visualPrompt = fullTag.replace(/^\[VISUAL[_\s]?CUE\s*:\s*/i, '').replace(/\]$/, '');

      if (visualPrompt) {
        // INJECT CONTEXT: We combine the lesson topic and environment with the specific cue.
        const contextPrompt = `World: ${config.environment}. Lesson Topic: ${localManifest.topic}. Specific Scene: ${visualPrompt}`;

        // REMOVED setIsImageLoading(true) here to prevent overlay on mid-game images

        // RE-ENABLED IN-GAME IMAGE GENERATION
        generateAdventureImage(
          contextPrompt,
          selectedStyle.label,
          true // NO TEXT for gameplay images
        ).then(newImg => {
          if (newImg) setCurrentImage(newImg);
        });
      }
    }

    // Clean text for display - Remove the tag entirely from the FINAL message stored
    responseText = rawResponse.replace(visualCueRegex, '')
      .replace(/\[SENTIMENT:\s*(\w+)\]/gi, '')
      .replace(/```json[\s\S]*?```/gi, '')
      .replace(/\[ADVENTURE_COMPLETE\]/gi, '') // Explicitly remove the tag using Regex
      .trim();

    if (questComplete) {
      // Trigger badge logic once
      handleQuestComplete();
    }

    // Update the message one last time with the cleaned text
    setMessages(prev => {
      const newMessages = [...prev];
      const lastIdx = newMessages.length - 1;
      if (newMessages[lastIdx].role === 'model') {
        newMessages[lastIdx].text = responseText;
      }
      return newMessages;
    });

    setIsLoading(false);
  };

  const handleQuestComplete = async () => {
    // Generate Badge Metadata & Image via AI
    let badgeData = {
      name: `Master of ${localManifest?.topic || 'Learning'}`,
      description: `Completed the quest.`,
      visualPrompt: `Vector game icon badge of ${localManifest?.topic}, circular, gold border`
    };

    try {
      if (localManifest?.topic) {
        // Dynamic generation
        const genData = await import('../services/geminiService').then(m => m.generateBadgeConfig(localManifest.topic));
        badgeData = genData;
      }
    } catch (e) {
      console.error("Badge text gen failed, using fallback", e);
    }

    // Generate Image based on specific prompt MIXED with user style
    // We combine the 'Vector Art' requirement with the User's chosen style (e.g. "Pixel Art")
    // to create a consistent thematic badge.
    const badgeImg = await generateAdventureImage(
      badgeData.visualPrompt,
      `Vector Art style blended with ${selectedStyle.label} technique`
    );

    const earnedBadge: Badge = {
      id: `b-${Date.now()}`,
      name: badgeData.name,
      description: badgeData.description,
      imageUrl: badgeImg || 'https://picsum.photos/200',
      earned: true
    };

    setBadges(prev => [...prev, earnedBadge]);
    setNewBadge(earnedBadge);
  };

  const Toast = () => (
    toastMessage ? (
      <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[100] animate-in fade-in slide-in-from-top-5 duration-300 pointer-events-none">
        <div className="bg-red-500/90 text-white px-6 py-3 rounded-full shadow-lg border border-red-400/50 backdrop-blur-md flex items-center gap-2">
          <AlertCircle className="w-5 h-5" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      </div>
    ) : null
  );

  const TeacherMenu = () => (
    <div className="absolute top-8 right-8 z-50">
      <div className="relative">
        <button
          onClick={() => setIsDevMenuOpen(!isDevMenuOpen)}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800/90 hover:bg-slate-700 text-purple-400 rounded-lg border border-purple-500/30 transition-colors backdrop-blur-sm"
        >
          <ShieldCheck className="w-4 h-4" />
          <span className="text-sm font-medium">Prototype Tools</span>
          <ChevronDown className={`w-4 h-4 transition-transform ${isDevMenuOpen ? 'rotate-180' : ''}`} />
        </button>

        {isDevMenuOpen && (
          <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200 origin-top-right">
            <div className="p-3 bg-purple-50 border-b border-purple-100">
              <p className="text-xs font-semibold text-purple-800 uppercase tracking-wider">Select Student</p>
            </div>
            <div className="max-h-48 overflow-y-auto">
              {MOCK_STUDENTS.map(student => (
                <label key={student.id} className="flex items-center gap-2 px-3 py-2 hover:bg-purple-50 cursor-pointer">
                  <input
                    type="radio"
                    name="studentSelect"
                    value={student.id}
                    checked={myStudentId === student.id}
                    onChange={() => setMyStudentId(student.id)}
                    className="text-purple-600 focus:ring-purple-500"
                  />
                  <div className="flex-1 text-sm text-gray-700">
                    <span className="font-medium">{student.name}</span>
                    <span className="ml-2 text-xs text-gray-500">({student.learningScore})</span>
                  </div>
                </label>
              ))}
            </div>

            <div className="p-3 bg-purple-50 border-b border-purple-100 border-t">
              <p className="text-xs font-semibold text-purple-800 uppercase tracking-wider">Prototype Controls</p>
            </div>
            <div className="p-1">
              <button
                onClick={handleDevUnlock}
                disabled={!myStudentId}
                className={`w-full text-left px-3 py-2 text-sm rounded-md flex items-center gap-2 ${!myStudentId
                  ? 'text-gray-400 cursor-not-allowed'
                  : 'text-gray-700 hover:bg-purple-50 hover:text-purple-700'
                  }`}
              >
                <Play className="w-4 h-4" />
                Force Unlock Adventure
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  // --- VIEW: BADGE CASE ---
  if (currentState === StudentState.BADGE_CASE) {
    return (
      <div className="min-h-screen bg-slate-900 text-white p-8 overflow-y-auto">
        <button
          onClick={() => setCurrentState(StudentState.ADVENTURE)} // Or back to landing
          className="mb-8 flex items-center text-slate-400 hover:text-white transition-colors group"
        >
          <ArrowLeft className="w-5 h-5 mr-2 group-hover:-translate-x-1 transition-transform" />
          <span className="font-medium">Back to Adventure</span>
        </button>

        <h1 className="text-4xl font-bold mb-2 text-center bg-gradient-to-r from-yellow-400 to-amber-600 bg-clip-text text-transparent">Hall of Mastery</h1>
        <p className="text-center text-slate-400 mb-12">Your collection of academic achievements</p>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
          {badges.map(badge => (
            <div key={badge.id} className={`relative group p-6 rounded-xl border transition-all duration-300 ${badge.earned
              ? 'bg-slate-800 border-yellow-500/30 hover:border-yellow-500 hover:shadow-lg hover:shadow-yellow-500/20'
              : 'bg-slate-800/50 border-slate-700 opacity-60 grayscale'
              }`}>
              <div className="aspect-square mb-4 rounded-full overflow-hidden bg-black/20 p-2">
                <img src={badge.imageUrl} alt={badge.name} className="w-full h-full object-cover rounded-full" />
              </div>
              <h3 className="font-bold text-lg text-center mb-1">{badge.name}</h3>
              <p className="text-xs text-center text-slate-400">{badge.description}</p>
              {badge.earned && (
                <div className="absolute top-3 right-3 text-yellow-500">
                  <Award className="w-5 h-5" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- VIEW: SETUP ---
  if (currentState === StudentState.SETUP) {
    return (
      <div className="min-h-screen bg-slate-900 text-white p-8 flex flex-col items-center justify-center relative">
        <TeacherMenu />
        <Toast />
        <button
          onClick={onBack}
          className="absolute top-8 left-8 flex items-center text-slate-400 hover:text-white transition-colors group"
        >
          <ArrowLeft className="w-5 h-5 mr-2 group-hover:-translate-x-1 transition-transform" />
          <span className="font-medium">Exit</span>
        </button>

        <div className="max-w-4xl w-full space-y-8">
          <div className="text-center">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
              Quest Creator
            </h1>
            <p className="text-slate-400 mt-2">Design your hero and choose your path</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Avatar Selection */}
            <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700">
              <div className="flex items-center gap-2 mb-4 text-purple-400">
                <User className="w-5 h-5" />
                <h3 className="font-semibold">Choose Archetype</h3>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {AVATAR_OPTIONS.map(opt => (
                  <div key={opt.id} className="relative group/item">
                    <button
                      onClick={() => !opt.locked && setSelectedAvatar(opt)}
                      disabled={opt.locked}
                      className={`w-full p-4 rounded-xl flex flex-col items-center gap-2 transition-all border ${opt.locked
                        ? 'bg-slate-800 border-slate-700 opacity-50 cursor-not-allowed grayscale'
                        : selectedAvatar.id === opt.id
                          ? 'bg-purple-900/50 border-purple-500 text-purple-100 shadow-[0_0_15px_rgba(168,85,247,0.2)]'
                          : 'bg-slate-700 hover:bg-slate-600 border-transparent'
                        }`}
                    >
                      <span className="text-3xl filter drop-shadow-md">{opt.icon}</span>
                      <span className="text-xs font-medium">{opt.label}</span>
                      {opt.locked && <Lock className="w-3 h-3 absolute top-2 right-2 text-slate-500" />}
                    </button>
                    {opt.locked && (
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-32 bg-black text-xs text-white p-2 rounded text-center opacity-0 group-hover/item:opacity-100 pointer-events-none transition-opacity z-10">
                        Complete a quest to unlock this hero.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Environment Selection */}
            <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700">
              <div className="flex items-center gap-2 mb-4 text-cyan-400">
                <MapPin className="w-5 h-5" />
                <h3 className="font-semibold">Select World</h3>
              </div>
              <div className="space-y-3">
                {ENVIRONMENT_OPTIONS.map(opt => (
                  <div key={opt.id} className="relative group/item">
                    <button
                      onClick={() => !opt.locked && setSelectedEnv(opt)}
                      disabled={opt.locked}
                      className={`w-full p-2 rounded-lg flex items-center gap-3 transition-all border ${opt.locked
                        ? 'bg-slate-800 border-slate-700 opacity-50 cursor-not-allowed grayscale'
                        : selectedEnv.id === opt.id
                          ? 'bg-cyan-900/50 border-cyan-500 text-cyan-100 shadow-[0_0_15px_rgba(34,211,238,0.2)]'
                          : 'bg-slate-700 hover:bg-slate-600 border-transparent'
                        }`}
                    >
                      <img src={opt.image} alt={opt.label} className="w-10 h-10 rounded object-cover border border-white/10" />
                      <span className="text-sm font-medium">{opt.label}</span>
                      {opt.locked && <Lock className="w-3 h-3 ml-auto text-slate-500" />}
                    </button>
                    {opt.locked && (
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-32 bg-black text-xs text-white p-2 rounded text-center opacity-0 group-hover/item:opacity-100 pointer-events-none transition-opacity z-10">
                        Complete a quest to unlock this world.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Style Selection */}
            <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700">
              <div className="flex items-center gap-2 mb-4 text-pink-400">
                <Palette className="w-5 h-5" />
                <h3 className="font-semibold">Visual Style</h3>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {STYLE_OPTIONS.map(opt => (
                  <div key={opt.id} className="relative group/item">
                    <button
                      onClick={() => !opt.locked && setSelectedStyle(opt)}
                      disabled={opt.locked}
                      className={`w-full p-3 rounded-xl flex flex-col items-center gap-2 transition-all border ${opt.locked
                        ? 'bg-slate-800 border-slate-700 opacity-50 cursor-not-allowed grayscale'
                        : selectedStyle.id === opt.id
                          ? 'bg-pink-900/50 border-pink-500 text-pink-100 shadow-[0_0_15px_rgba(236,72,153,0.2)]'
                          : 'bg-slate-700 hover:bg-slate-600 border-transparent'
                        }`}
                    >
                      {opt.image && (
                        <img src={opt.image} alt={opt.label} className="w-12 h-12 rounded-lg object-cover border border-white/10 mb-1" />
                      )}
                      <span className="text-xs font-medium text-center">{opt.label}</span>
                      {opt.locked && <Lock className="w-3 h-3 absolute top-2 right-2 text-slate-500" />}
                    </button>
                    {opt.locked && (
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-32 bg-black text-xs text-white p-2 rounded text-center opacity-0 group-hover/item:opacity-100 pointer-events-none transition-opacity z-10">
                        Complete a quest to unlock this style.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>


          </div>

          <div className="flex justify-center pt-8">
            <button
              onClick={handleFinishSetup}
              className="px-8 py-4 bg-white text-slate-900 rounded-full font-bold text-lg hover:scale-105 transition-transform shadow-lg shadow-purple-500/20"
            >
              Enter the Portal
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- VIEW: WAITING ---
  if (currentState === StudentState.WAITING) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 relative">
        <TeacherMenu />
        <Toast />
        <button
          onClick={onBack}
          className="absolute top-8 left-8 flex items-center text-slate-400 hover:text-white transition-colors group"
        >
          <ArrowLeft className="w-5 h-5 mr-2 group-hover:-translate-x-1 transition-transform" />
          <span className="font-medium">Exit</span>
        </button>

        <div className="text-center space-y-6 max-w-md">
          <div className="relative w-24 h-24 mx-auto">
            <div className="absolute inset-0 bg-purple-500 rounded-full animate-ping opacity-20"></div>
            <div className="relative bg-slate-800 p-4 rounded-full border-2 border-purple-500 flex items-center justify-center h-full w-full">
              <Lock className="w-8 h-8 text-purple-400" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-white">Waiting for Quest Authorization</h2>

          {!localManifest ? (
            <p className="text-amber-400">Lesson data is not available. The teacher may need to generate a new lesson plan.</p>
          ) : (
            <p className="text-slate-400">The Teacher must unlock the lesson dimension. Stand by, {config.characterType}.</p>
          )}

          {preloadedImage && localManifest && (
            <p className="text-xs text-green-400 mt-4 animate-pulse flex items-center justify-center gap-1">
              <Sparkles className="w-3 h-3" /> Environment Rendered & Ready
            </p>
          )}

          {!isUnlocked && (
            <p className="text-xs text-slate-600 mt-8">
              (Teacher needs to click "Unlock" in Teacher Portal, or use the menu above)
            </p>
          )}
        </div>
      </div>
    );
  }

  // --- VIEW: ADVENTURE (MAIN) ---
  return (
    <div className="h-screen bg-slate-950 text-white flex overflow-hidden relative">
      {showSRModal && (
        <Modal title="Speech Recognition Unavailable" onClose={() => setShowSRModal(false)}>
          <div className="text-slate-400 text-sm space-y-4">
            <p>
              It seems your browser does not support the Web Speech API, which is needed for voice input.
            </p>
            <p>
              For the best experience, we recommend using the latest version of{' '}
              <a href="https://www.google.com/chrome/" target="_blank" rel="noopener noreferrer" className="text-purple-400 hover:underline">
                Google Chrome
              </a>
              . You can still type your responses.
            </p>
          </div>
        </Modal>
      )}
      {/* Teacher Menu Removed Here */}

      {/* INCOMING CALL OVERLAY */}
      {isIncomingCall && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-800 p-8 rounded-2xl border border-indigo-500 shadow-2xl max-w-sm w-full text-center space-y-6 animate-in zoom-in-95 duration-200">
            <div className="relative w-24 h-24 mx-auto">
              <div className="absolute inset-0 bg-indigo-500 rounded-full animate-ping opacity-25"></div>
              <div className="bg-indigo-600 rounded-full w-full h-full flex items-center justify-center z-10 relative border-4 border-slate-800">
                <Phone className="w-10 h-10 text-white animate-pulse" />
              </div>
            </div>

            <div>
              <h3 className="text-xl font-bold text-white">Incoming Call</h3>
              <p className="text-indigo-200 mt-1">Teacher is requesting live chat</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={handleDenyCall}
                className="bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/50 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all"
              >
                <PhoneOff className="w-5 h-5" />
                Deny
              </button>
              <button
                onClick={handleAcceptCall}
                className="bg-green-600 hover:bg-green-500 text-white py-3 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all shadow-lg shadow-green-600/20"
              >
                <Phone className="w-5 h-5" />
                Accept
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Badge Earned Overlay */}
      {newBadge && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md animate-in fade-in duration-500">
          <div className="bg-slate-900 p-8 rounded-3xl border-2 border-yellow-500 shadow-[0_0_50px_rgba(234,179,8,0.5)] max-w-md text-center transform scale-100 animate-in zoom-in-50 duration-500">
            <div className="mb-6 relative">
              <div className="absolute inset-0 bg-yellow-500 blur-3xl opacity-20 rounded-full"></div>
              <img src={newBadge.imageUrl} alt="Badge" className="w-48 h-48 mx-auto rounded-full border-4 border-yellow-500 relative z-10" />
            </div>
            <h2 className="text-3xl font-bold text-yellow-400 mb-2 uppercase tracking-wide">Quest Complete!</h2>
            <p className="text-white text-xl font-semibold mb-2">{newBadge.name}</p>
            <p className="text-slate-400 mb-8">{newBadge.description}</p>
            <div className="flex gap-4 justify-center">
              <button
                onClick={() => { setNewBadge(null); setCurrentState(StudentState.BADGE_CASE); }}
                className="px-6 py-3 bg-yellow-600 text-black font-bold rounded-xl hover:bg-yellow-500 transition-colors"
              >
                Open Badge Case
              </button>
              <button
                onClick={() => setNewBadge(null)}
                className="px-6 py-3 bg-slate-800 text-white font-medium rounded-xl hover:bg-slate-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visual Context Column (Left) */}
      <div className="w-1/2 relative bg-black hidden md:block">
        <img
          src={currentImage}
          alt="Adventure Scene"
          className="w-full h-full object-cover opacity-80 transition-opacity duration-1000"
        />

        {/* Audio Toggle Overlay */}
        <div className="absolute top-4 right-4 z-[25] flex gap-2">
          <button
            onClick={() => {
              if (isAudioEnabled) stopAudio();
              setIsAudioEnabled(!isAudioEnabled);
            }}
            className="p-2 bg-black/50 hover:bg-black/70 rounded-full text-white backdrop-blur-sm transition-colors border border-white/20"
            title={isAudioEnabled ? "Mute Audio" : "Unmute Audio"}
          >
            {isAudioEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-red-500" />}
          </button>
        </div>

        {/* Loading Overlay */}
        {isImageLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm z-10 animate-in fade-in duration-200">
            <div className="flex flex-col items-center gap-3 bg-slate-900/80 p-6 rounded-2xl border border-purple-500/30">
              <Loader2 className="w-10 h-10 text-purple-400 animate-spin" />
              <span className="text-purple-200 text-sm font-medium animate-pulse">Generating Scene...</span>
            </div>
          </div>
        )}

        {/* Nav Overlay */}
        <div className="absolute top-0 left-0 p-6 z-20">
          <button
            onClick={onBack}
            className="flex items-center text-white/70 hover:text-white transition-colors bg-black/30 backdrop-blur-sm px-3 py-1.5 rounded-lg"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            <span className="text-xs font-medium">Exit Adventure</span>
          </button>
        </div>

        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-slate-950 to-transparent p-6 pt-16 pointer-events-none">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-xl font-bold text-white drop-shadow-md">{localManifest?.topic || 'Adventure'}</h2>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className="px-2 py-1 bg-black/50 backdrop-blur rounded text-xs border border-white/20">
                  {config.characterType}
                </span>
                <span className="px-2 py-1 bg-black/50 backdrop-blur rounded text-xs border border-white/20">
                  {config.environment}
                </span>
                {localManifest?.standards?.map((std, i) => (
                  <span key={i} className="px-2 py-1 bg-purple-900/60 backdrop-blur rounded text-xs border border-purple-500/30 flex items-center gap-1">
                    <Award className="w-3 h-3 text-purple-300" />
                    {std}
                  </span>
                ))}
              </div>
            </div>
            {/* Badges Widget */}
            <div className="flex gap-1 pointer-events-auto cursor-pointer" onClick={() => setCurrentState(StudentState.BADGE_CASE)}>
              {badges.filter(b => b.earned).map(b => (
                <div key={b.id} className="w-8 h-8 rounded-full bg-yellow-500/20 border border-yellow-500 p-1 tooltip" title={b.name}>
                  <img src={b.imageUrl} className="w-full h-full rounded-full" alt="badge" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Loading Indicator for visuals (Static) */}
        {!isImageLoading && (
          <div className="absolute bottom-6 left-6">
            <div className="flex items-center gap-2 text-xs text-white/50 bg-black/40 px-3 py-1 rounded-full backdrop-blur-sm">
              <Sparkles className="w-3 h-3" /> Visual Link: Active
            </div>
          </div>
        )}
      </div>

      {/* Narrative & Chat Column (Right) */}
      <div className="flex-1 flex flex-col bg-slate-900 border-l border-slate-800">
        {/* Mobile Header with Back Button */}
        <div className="md:hidden p-4 border-b border-slate-800 flex justify-between items-center">
          <span className="font-bold text-purple-400">EduQuest</span>
          <button onClick={onBack} className="p-2 text-slate-400"><ArrowLeft className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl p-4 ${msg.role === 'user'
                ? 'bg-purple-600 text-white rounded-br-none'
                : 'bg-slate-800 text-slate-200 border border-slate-700 rounded-bl-none'
                }`}>
                {msg.role === 'model' && (
                  <div className="flex items-center gap-2 mb-2 text-purple-400 text-xs uppercase font-bold tracking-wider">
                    <Sparkles className="w-3 h-3" /> AI Guide
                  </div>
                )}
                {/* Apply Bold Text Parsing here */}
                <MessageBubble text={msg.text} />
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-slate-800 rounded-2xl p-4 rounded-bl-none border border-slate-700 flex gap-2">
                <span className="w-2 h-2 bg-slate-500 rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-slate-500 rounded-full animate-bounce delay-100"></span>
                <span className="w-2 h-2 bg-slate-500 rounded-full animate-bounce delay-200"></span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 bg-slate-950 border-t border-slate-800">
          <div className="relative">
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder={isListening ? "Listening..." : "What do you do next?"}
              className={`w-full bg-slate-900 text-white rounded-xl border pl-4 pr-12 py-4 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none shadow-inner ${isListening ? 'border-red-500 animate-pulse' : 'border-slate-700'}`}
              disabled={isLoading}
            />
            <div className="absolute right-2 top-2 bottom-2 flex items-center gap-1">
              {/* Mic Button */}
              <button
                onClick={toggleMic}
                className={`p-2 rounded-lg transition-colors ${isListening ? 'bg-red-500/20 text-red-500' : 'text-slate-400 hover:text-white'}`}
                title="Speak"
              >
                <Mic className="w-5 h-5" />
              </button>
              <button
                onClick={() => handleSendMessage()}
                disabled={!inputValue || isLoading}
                className="p-2 bg-purple-600 text-white rounded-lg hover:bg-purple-500 transition-colors disabled:opacity-50 disabled:bg-slate-700"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div >
  );
};

export default StudentPortal;