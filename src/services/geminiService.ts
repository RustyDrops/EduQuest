import { GoogleGenAI, Type, Modality } from "@google/genai";
import { LessonManifest, AdventureConfig } from "../types";
import { SYSTEM_INSTRUCTION_TEACHER, SYSTEM_INSTRUCTION_STUDENT_BASE } from "../constants";
import AudioWorker from './audioWorker?worker'; // Vite Worker Import

// Helper to safely get the API key
const getApiKey = (): string => {
  const key = process.env.API_KEY;
  if (!key) {
    console.warn("API_KEY not found in process.env");
    return "";
  }
  return key;
};

// Initialize the client
let clientInstance: GoogleGenAI | null = null;

const createClient = () => {
  if (!clientInstance) {
    clientInstance = new GoogleGenAI({ apiKey: getApiKey() });
  }
  return clientInstance;
};

// Audio Context Singleton for TTS
let audioCtx: AudioContext | null = null;
let audioQueueStartTime = 0;
const activeSources = new Set<AudioBufferSourceNode>();
let currentPlaybackId = 0; // Token to cancel stale streams

// Initialize Audio Worker
const audioWorker = new AudioWorker();

// Persistent Listener Optimization
// We use a single listener and a Map to avoid adding/removing listeners for every chunk.
interface PendingDecode {
  resolve: (data: Float32Array) => void;
  reject: (err: any) => void;
}
const pendingDecodes = new Map<string, PendingDecode>();

audioWorker.onmessage = (e: MessageEvent) => {
  const { id, pcmData, error } = e.data;

  const request = pendingDecodes.get(id);
  if (!request) return;

  pendingDecodes.delete(id);

  if (error) {
    console.error("Audio Worker Error:", error);
    request.reject(error);
  } else {
    request.resolve(pcmData as Float32Array);
  }
};

const getAudioContext = () => {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  }
  return audioCtx;
};

// EXPORTED: Call this on a user interaction (button click) to unlock audio
export const initializeAudio = async () => {
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
};

export const stopAudio = () => {
  // 1. Stop Browser Native TTS
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }

  const ctx = getAudioContext();

  // 2. Invalidate any ongoing TTS streams
  currentPlaybackId++;

  // 2. Stop all currently playing sources
  activeSources.forEach(source => {
    try {
      source.stop();
    } catch (e) {
      // Ignore errors if source already stopped
    }
  });
  activeSources.clear();

  // 3. Reset the time cursor to NOW so next speech starts immediately
  if (ctx) {
    audioQueueStartTime = ctx.currentTime;
  }
};

export const generateLessonManifest = async (topic: string, fileData?: { mimeType: string; data: string } | null): Promise<LessonManifest | null> => {
  const ai = createClient();
  try {
    const promptText = `Create a lesson plan and adventure manifest for the topic: ${topic}. Target audience: 8th grade.`;

    const parts: any[] = [{ text: promptText }];

    if (fileData) {
      parts.push({
        inlineData: {
          mimeType: fileData.mimeType,
          data: fileData.data
        }
      });
    }

    const responsePromise = ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: { parts },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION_TEACHER,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            topic: { type: Type.STRING },
            gradeLevel: { type: Type.STRING },
            objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
            narrativeHook: { type: Type.STRING },
            modules: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  concept: { type: Type.STRING },
                  socraticQuestion: { type: Type.STRING }
                }
              }
            },
            approvedSites: { type: Type.ARRAY, items: { type: Type.STRING } },
            standards: { type: Type.ARRAY, items: { type: Type.STRING } },
            vocabulary: { type: Type.ARRAY, items: { type: Type.STRING } }
          }
        }
      }
    });

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Request timed out after 45 seconds")), 45000)
    );

    const response = await Promise.race([responsePromise, timeoutPromise]) as any;

    if (response.text) {
      // 1. Strip Markdown Code Blocks if present (Common Gemini behavior)
      let cleanJson = response.text.replace(/```json\n?|```/g, "").trim();

      console.log("--- RAW AI RESPONSE ---");
      console.log(cleanJson);
      console.log("-----------------------");

      // 2. Parse JSON
      let parsed: any;
      try {
        parsed = JSON.parse(cleanJson);
        console.log("--- PARSED OBJECT ---", parsed);
      } catch (e) {
        console.error("JSON Parse Error:", e);
        return null;
      }

      // 3. Strict Type Sanitization
      const finalManifest = {
        topic: String(parsed.topic || "Untitled Lesson"),
        gradeLevel: String(parsed.gradeLevel || "Grade 8"),
        objectives: Array.isArray(parsed.objectives) ? parsed.objectives.map(String) : [],
        narrativeHook: String(parsed.narrativeHook || "Welcome to the adventure."),
        modules: Array.isArray(parsed.modules)
          ? parsed.modules.map((m: any) => ({
            title: String(m?.title || "Untitled Module"),
            concept: String(m?.concept || "General Concept"),
            socraticQuestion: String(m?.socraticQuestion || "Explore this concept.")
          }))
          : [],
        approvedSites: Array.isArray(parsed.approvedSites) ? parsed.approvedSites.map(String) : [],
        standards: Array.isArray(parsed.standards) ? parsed.standards.map(String) : [],
        vocabulary: Array.isArray(parsed.vocabulary) ? parsed.vocabulary.map(String) : []
      };

      console.log("--- FINAL MANIFEST ---", finalManifest);
      return finalManifest;
    }
    return null;
  } catch (error) {
    console.error("Error generating lesson manifest:", error);
    return null;
  }
};

export const generateAdventureImage = async (prompt: string, style: string, noText: boolean = false): Promise<string | null> => {
  const ai = createClient();
  try {
    let fullPrompt = `Scene description: ${prompt}. Art style: ${style}. High quality, immersive, educational context.`;
    // STRICTLY NO TEXT FOR ALL IMAGES (Correcting previous split logic)
    // The user wants absolutely no text, even on opening movie posters, to avoid AI gibberish.
    const strictNoTextPrompt = " ABSOLUTELY NO TEXT. NO WORDS, NO LABELS, NO WATERMARKS, NO SIGNAGE, NO TYPOGRAPHY. Pure visual illustration only.";

    fullPrompt += strictNoTextPrompt;

    /* REPLACED LOGIC:
    if (noText) {
      fullPrompt += " ABSOLUTELY NO TEXT...";
    } else {
      fullPrompt += " Cinematic composition, movie poster style.";
    } 
    */

    const response = await ai.models.generateContent({
      model: "gemini-3-pro-image-preview",
      contents: { parts: [{ text: fullPrompt }] },
      config: {
        // No responseMimeType for image generation models generally
        imageConfig: {
          aspectRatio: "9:16", // Changed to Portrait to match Sidebar
          imageSize: "1K"
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Error generating image:", error);
    return null;
  }
};

export const generateAdventureIntro = async (
  config: AdventureConfig,
  manifest: LessonManifest,
  studentName: string
): Promise<string> => {
  const ai = createClient();
  try {
    const firstModule = manifest.modules && manifest.modules.length > 0 ? manifest.modules[0] : null;
    const firstModuleContext = firstModule ? `First Module: ${firstModule.title} (Concept: ${firstModule.concept})` : "General Investigation";

    const prompt = `
      You are the Dungeon Master for an educational adventure.
      
      CONTEXT:
      Student: ${studentName} (Playing as: ${config.characterType})
      Setting: ${config.environment}
      Visual Style: ${config.visualStyle}
      Lesson Topic: ${manifest.topic}
      Narrative Hook: ${manifest.narrativeHook}
      ${firstModuleContext}

      TASK:
      Write a short, immersive opening paragraph (2-3 sentences max) to start the adventure. 
      - Address the student by their character type (e.g., "Welcome, Detective ${studentName}" or just "Detective").
      - Set the scene in the ${config.environment}.
      - Connect the lesson topic to the setting immediately.
      - Present an immediate THREAT or PUZZLE related to the first module.
      - End with a specific critical thinking question: "The [Problem] is blocking the [System]. What specific action will you take to fix it, and why will that allow the [Concept] to work?"
      - DO NOT ask "What do you do?". Be specific.
      
      Tone: Exciting, urgent, atmospheric.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: { parts: [{ text: prompt }] },
    });

    return response.text?.trim() || `Welcome, ${config.characterType}! You are in the ${config.environment}. Your quest: ${manifest.topic}. Begin!`;
  } catch (error) {
    console.error("Error generating intro:", error);
    return `Welcome, ${config.characterType}! You have arrived at the ${config.environment}. Your mission: ${manifest.topic}.`;
  }
};

export const chatWithSocraticAI = async (
  history: { role: string; parts: { text: string }[] }[],
  message: string,
  config: AdventureConfig,
  manifest: LessonManifest,
  studentProfile?: { name: string; score: number }
): Promise<string> => {
  const ai = createClient();

  let adaptabilityContext = "";
  if (studentProfile) {
    if (studentProfile.score < 70) {
      adaptabilityContext = `STUDENT STATUS: NEEDS SUPPORT. Provide scaffolding and encouragement.`;
    } else if (studentProfile.score > 85) {
      adaptabilityContext = `STUDENT STATUS: EXCELLING. Challenge them with deeper questions.`;
    }
  }

  const dynamicInstruction = `
    ${SYSTEM_INSTRUCTION_STUDENT_BASE}
    
    CURRENT CONTEXT:
    Student Name: ${studentProfile?.name || "Student"}
    ${adaptabilityContext}
    CURRENT CONTEXT:
    Student Character: ${config.characterType}
    Environment: ${config.environment}
    Visual Style: ${config.visualStyle}
    Lesson Topic: ${manifest.topic}
    Key Terminology: ${JSON.stringify(manifest.vocabulary)}
    Target Grade Level: ${manifest.gradeLevel || "Grade 8"}
    Core Concept Modules: ${JSON.stringify(manifest.modules)}
    
    Your goal is to guide them through the adventure story.
    Use the 'modules' as the plot points for the story.
    Make them be the hero who solves the problems!
  `;

  try {
    const chat = ai.chats.create({
      model: "gemini-3-flash-preview",
      config: {
        systemInstruction: dynamicInstruction,
      },
      history: history,
    });

    const response = await chat.sendMessage({ message: message });
    return response.text || "I'm having trouble connecting to the adventure dimension. Try again?";
  } catch (error) {
    console.error("Error in chat:", error);
    return "The connection to the AI core was interrupted. Please check your API key.";
  }
};

export const streamChatWithSocraticAI = async (
  history: { role: string; parts: { text: string }[] }[],
  message: string,
  config: AdventureConfig,
  manifest: LessonManifest,
  onChunk: (text: string) => void,
  studentProfile?: { name: string; score: number },
  onSentimentChange?: (sentiment: 'engaged' | 'bored' | 'frustrated' | 'confused' | 'excited') => void
): Promise<string> => {
  const ai = createClient();

  let adaptabilityContext = "";
  if (studentProfile) {
    if (studentProfile.score < 70) {
      adaptabilityContext = `
      STUDENT STATUS: NEEDS SUPPORT (Score: ${studentProfile.score})
      ADAPTATION INSTRUCTION: The student is struggling. 
      - Use simpler vocabulary and analogies.
      - Break down questions into smaller steps.
      - Be highly encouraging and supportive.
      - Do NOT lower the standards, but provides more scaffolding.
      `;
    } else if (studentProfile.score > 85) {
      adaptabilityContext = `
      STUDENT STATUS: EXCELLING (Score: ${studentProfile.score})
      ADAPTATION INSTRUCTION: The student is a high performer.
      - Challenge them with deeper, second-order questions.
      - Use more sophisticated vocabulary.
      - Move faster through basic concepts.
      - Expect high-quality reasoning.
      `;
    } else {
      adaptabilityContext = `
      STUDENT STATUS: BALANCED (Score: ${studentProfile.score})
      ADAPTATION INSTRUCTION: Standard Socratic method.
      `;
    }
  }

  const dynamicInstruction = `
    ${SYSTEM_INSTRUCTION_STUDENT_BASE}

    CURRENT CONTEXT:
    Student Name: ${studentProfile?.name || "Student"}
    ${adaptabilityContext}
    Student Character: ${config.characterType}
    Environment: ${config.environment}
    Visual Style: ${config.visualStyle}
    Lesson Topic: ${manifest.topic}
    Key Terminology: ${JSON.stringify(manifest.vocabulary)}
    Target Grade Level: ${manifest.gradeLevel || "Grade 8"}
    Core Concept Modules: ${JSON.stringify(manifest.modules)}

    Your goal is to guide them through the adventure story.
    Use the 'modules' as the plot points for the story.
    Make them be the hero who solves the problems!
  `;

  try {
    const chat = ai.chats.create({
      model: "gemini-3-flash-preview",
      config: {
        systemInstruction: dynamicInstruction,
      },
      history: history,
    });

    const result = await chat.sendMessageStream({ message: message });
    let fullText = "";

    // @ts-ignore
    for await (const chunk of result) {
      const chunkText = chunk.text;
      if (chunkText) {
        fullText += chunkText;

        // Parse out any sentiment tags: [SENTIMENT: state]
        const sentimentMatch = chunkText.match(/\[SENTIMENT:\s*(\w+)\]/i);
        if (sentimentMatch && onSentimentChange) {
          const sentimentState = sentimentMatch[1].toLowerCase();
          if (['engaged', 'bored', 'frustrated', 'confused', 'excited'].includes(sentimentState)) {
            onSentimentChange(sentimentState as any);
          }
        }

        // Clean text for UI
        const cleanChunk = chunkText.replace(/\[SENTIMENT:\s*\w+\]/gi, '');
        if (cleanChunk) onChunk(cleanChunk);
      }
    }

    return fullText || "I'm having trouble connecting to the adventure dimension. Try again?";
  } catch (error) {
    console.error("Error in chat stream:", error);
    return "The connection to the AI core was interrupted. Please check your API key.";
  }
};

// --- GEMINI 2.5 TTS STREAMING IMPLEMENTATION ---

export const speakText = async (text: string) => {
  if (!text || text.trim().length === 0) return;

  // Extra cleaning
  let cleanText = text.replace(/\[VISUAL[_\s]?CUE\s*:[\s\S]*?\]/gi, '').trim();
  cleanText = cleanText.replace(/\[SENTIMENT:\s*(\w+)\]/gi, '').trim();
  // Strip the "Hidden State" JSON block so it is not read aloud
  cleanText = cleanText.replace(/```json[\s\S]*?```/gi, '').trim();
  cleanText = cleanText.replace(/\*\*/g, '').replace(/\*/g, '');

  if (cleanText.length === 0) return;

  // --- BROWSER NATIVE TTS (INSTANT SPEED) ---
  // The user requested a faster tool. Web Speech API is zero-latency.

  // --- POCKET TTS SERVER (PRIORITY: STREAMING) ---
  const LOCAL_TTS_URL = 'http://localhost:5050/stream';

  try {
    const controller = new AbortController();
    // Shorter timeout for FIRST BYTE (latency check), but long enough for stream
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(LOCAL_TTS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (response.ok && response.body) {
      const reader = response.body.getReader();
      const ctx = getAudioContext();

      // Ensure context is running
      if (ctx.state === 'suspended') await ctx.resume();

      // Ensure we append to the end of the current queue
      // If the queue is in the past, reset it to now
      if (audioQueueStartTime < ctx.currentTime) {
        audioQueueStartTime = ctx.currentTime;
      }

      // Keep track of this specific playback session
      const playbackId = currentPlaybackId;

      const processStream = async () => {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (currentPlaybackId !== playbackId) {
              // Playback was cancelled / stopped
              await reader.cancel();
              break;
            }

            // Value is Uint8Array (PCM Int16 Bytes)
            if (value) {
              await schedulePcmChunk(value, ctx);
            }
          }
        } catch (e) {
          console.error("Stream Playback Error", e);
        }
      };

      await processStream();

      // Return a promise that resolves when the audio finishes playing
      return new Promise<void>((resolve) => {
        const checkDone = () => {
          // If cancelled
          if (currentPlaybackId !== playbackId) {
            resolve();
            return;
          }
          // If queue has drained
          if (ctx.currentTime >= audioQueueStartTime - 0.1) {
            resolve();
          } else {
            setTimeout(checkDone, 100);
          }
        };
        checkDone();
      });
    }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') {
      console.warn("Local TTS Stream Failed, falling back to browser", e);
    }
  }

  // --- BROWSER NATIVE TTS (FALLBACK) ---
  if ('speechSynthesis' in window) {
    // Cancel any previous speaking to ensure new sentence cuts through immediately
    // window.speechSynthesis.cancel(); 
    // Actually, for sentence chaining, we don't want to cancel global, just queue.
    // But StudentPortal handles queuing. 

    const utterance = new SpeechSynthesisUtterance(cleanText);

    // Select a decent voice if available
    let voices = window.speechSynthesis.getVoices();

    // Chrome specific: Voices might not be loaded yet. Wait for them up to 500ms.
    if (!voices || voices.length === 0) {
      await new Promise<void>(resolve => {
        const check = () => {
          voices = window.speechSynthesis.getVoices();
          if (voices.length > 0) resolve();
        };
        window.speechSynthesis.onvoiceschanged = check;
        setTimeout(resolve, 500); // Give up after 500ms
      });
      // Refresh list one last time
      voices = window.speechSynthesis.getVoices();
    }

    // Try to find a "Female" or "Natural" or "Google" voice
    // "Microsoft Zira" is a common detailed female voice on Windows
    // "Google US English" is often female
    const preferredVoice = voices.find(v =>
      v.name.includes("Zira") ||
      v.name.includes("Female") ||
      (v.name.includes("Google") && v.name.includes("English")) ||
      v.name.includes("Natural")
    ) || voices[0];

    if (preferredVoice) utterance.voice = preferredVoice;

    // Smoother settings: Slower rate and slightly higher pitch often sound less robotic
    utterance.rate = 0.9;
    utterance.pitch = 1.05;

    // Return a promise that resolves when THIS utterance finishes
    // This allows the queue in StudentPortal to play them in order
    return new Promise<void>((resolve) => {
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve(); // Resolve anyway to not block queue
      window.speechSynthesis.speak(utterance);
    });
  }
};

/* GEMINI TTS IMPLEMENTATION (SAVED FOR LATER)
export const speakTextGemini = async (text: string) => {
  ... (previous code) ...
};
*/

const decodePcm = (input: string | Uint8Array): Promise<Float32Array> => {
  return new Promise((resolve, reject) => {
    const id = Math.random().toString(36).substring(7);
    pendingDecodes.set(id, { resolve, reject });

    if (typeof input === 'string') {
      audioWorker.postMessage({ base64: input, id });
    } else {
      // Transfer the buffer to avoid copy
      // We must clone if we want to reuse the buffer, but here we can transfer
      // Note: fetch streams give us a Uint8Array backed by a buffer.
      // We should copy the slice we need or transfer the buffer. 
      // Safer to just send the view and let the worker handle it (structured clone).
      audioWorker.postMessage({ buffer: input, id });
    }
  });
};

const schedulePcmChunk = async (data: string | Uint8Array, ctx: AudioContext) => {
  try {
    const float32Data = await decodePcm(data);
    const sampleRate = 24000; // Gemini 2.5 TTS native rate

    const buffer = ctx.createBuffer(1, float32Data.length, sampleRate);
    buffer.copyToChannel(float32Data as any, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    // Track active sources for cancellation
    source.onended = () => {
      activeSources.delete(source);
    };


    activeSources.add(source);

    // Check again to ensure continuity
    if (audioQueueStartTime < ctx.currentTime) {
      audioQueueStartTime = ctx.currentTime;
    }

    source.start(audioQueueStartTime);

    // Advance the time cursor by the duration of this chunk
    audioQueueStartTime += buffer.duration;
  } catch (err) {
    console.error("Error scheduling audio buffer:", err);
  }
};


export const generateQuiz = async (manifest: LessonManifest, history: any[]): Promise<any[]> => {
  const ai = createClient();
  try {
    const prompt = `
       Based on the lesson "${manifest.topic}" and the adventure history provided, generate a 5-question multiple-choice quiz.
       The questions should test the concepts covered in the modules: ${JSON.stringify(manifest.modules)}.
       Assessment Context: The student just played through this adventure.
       
       OUTPUT JSON ONLY:
       [
         {
           "question": "Question text",
           "options": ["A", "B", "C", "D"],
           "correctAnswer": "The correct option text"
         }
       ]
     `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: { parts: [{ text: prompt }] },
      config: { responseMimeType: "application/json" }
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
    return [];
  } catch (e) {
    console.error("Quiz gen error", e);
    return [];
  }
};

export const generateBadgeConfig = async (topic: string): Promise<{ name: string; description: string; visualPrompt: string }> => {
  const ai = createClient();
  try {
    const prompt = `
      You are rewarding a student for completing a lesson on: "${topic}".
      Generate a cool, academic-fantasy RPG badge achievement.

      OUTPUT JSON ONLY:
      {
        "name": "Title of Badge (Max 3 words, e.g. 'Neural Architect', 'Fraction Master')",
        "description": "Short 1-sentence description of the achievement",
        "visualPrompt": "Description of the badge icon for an image generator (vector art style, circular, gold border)"
      }
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: { parts: [{ text: prompt }] },
      config: { responseMimeType: "application/json" }
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
    throw new Error("No badge data");
  } catch (error) {
    console.error("Badge Gen Error", error);
    // Fallback
    return {
      name: `Master of ${topic}`,
      description: `Completed the ${topic} quest.`,
      visualPrompt: `Gold badge icon representing ${topic}, vector art`
    };
  }
};
