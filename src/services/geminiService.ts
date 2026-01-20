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
  const ctx = getAudioContext();

  // 1. Invalidate any ongoing TTS streams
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

    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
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
            approvedSites: { type: Type.ARRAY, items: { type: Type.STRING } }
          }
        }
      }
    });

    if (response.text) {
      // 1. Strip Markdown Code Blocks if present (Common Gemini behavior)
      let cleanJson = response.text.replace(/```json\n?|```/g, "").trim();

      // 2. Parse JSON
      let parsed: any;
      try {
        parsed = JSON.parse(cleanJson);
      } catch (e) {
        console.error("JSON Parse Error:", e);
        return null;
      }

      // 3. Strict Type Sanitization
      return {
        topic: String(parsed.topic || "Untitled Lesson"),
        gradeLevel: String(parsed.gradeLevel || "Grade 8"),
        narrativeHook: String(parsed.narrativeHook || "Welcome to the adventure."),
        objectives: Array.isArray(parsed.objectives) ? parsed.objectives.map(String) : [],
        modules: Array.isArray(parsed.modules)
          ? parsed.modules.map((m: any) => ({
            title: String(m?.title || "Untitled Module"),
            concept: String(m?.concept || "General Concept"),
            socraticQuestion: String(m?.socraticQuestion || "What do you think?")
          }))
          : [],
        approvedSites: Array.isArray(parsed.approvedSites) ? parsed.approvedSites.map(String) : [],
        standards: Array.isArray(parsed.standards) ? parsed.standards.map(String) : [],
        vocabulary: Array.isArray(parsed.vocabulary) ? parsed.vocabulary.map(String) : []
      };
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
    if (noText) {
      fullPrompt += " NO text, NO words, NO labels, NO typography, clear visual only.";
    }

    const response = await ai.models.generateContent({
      model: "gemini-3-pro-image-preview",
      contents: { parts: [{ text: fullPrompt }] },
      config: {
        // No responseMimeType for image generation models generally
        imageConfig: {
          aspectRatio: "1:1",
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
    Core Concept Modules: ${JSON.stringify(manifest.modules)}
    
    Your goal is to guide them through the modules one by one.
    Do not lecture. Ask questions.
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
    Core Concept Modules: ${JSON.stringify(manifest.modules)}

    Your goal is to guide them through the modules one by one.
    Do not lecture. Ask questions.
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
    for await (const chunk of result.stream) {
      const chunkText = chunk.text();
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

  // Extra cleaning to ensure we don't speak tags if regex failed earlier
  let cleanText = text.replace(/\[VISUAL[_\s]?CUE\s*:[\s\S]*?\]/gi, '').trim();
  cleanText = cleanText.replace(/\*\*/g, '').replace(/\*/g, '');

  if (cleanText.length === 0) return;

  const ctx = getAudioContext();
  // Ensure we try to resume if suspended, though initializeAudio should have handled this
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch (e) {
      console.warn("Could not resume audio context:", e);
    }
  }

  // Reset the queue timer if we've fallen behind (e.g. new sentence started)
  // Use a tiny buffer to prevent cutting off if we are slightly desynced
  if (audioQueueStartTime < ctx.currentTime) {
    audioQueueStartTime = ctx.currentTime + 0.01; // Start almost immediately (10ms buffer)
  }

  const ai = createClient();
  const myPlaybackId = currentPlaybackId; // Capture ID for this run

  try {
    // Use generateContentStream for audio chunking
    const responseStream = await ai.models.generateContentStream({
      model: "gemini-2.5-flash-preview-tts",
      contents: { parts: [{ text: cleanText }] },
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            // Switched to Kore (Female) as requested
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    for await (const chunk of responseStream) {
      // Check if we've been stopped/cancelled
      if (myPlaybackId !== currentPlaybackId) {
        break;
      }

      const base64Audio = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        await schedulePcmChunk(base64Audio, ctx);
      }
    }
  } catch (error) {
    console.error("TTS Stream Error:", error);
  }
};

const decodePcm = (base64: string): Promise<Float32Array> => {
  return new Promise((resolve, reject) => {
    const id = Math.random().toString(36).substring(7);
    pendingDecodes.set(id, { resolve, reject });
    audioWorker.postMessage({ base64, id });
  });
};

const schedulePcmChunk = async (base64: string, ctx: AudioContext) => {
  try {
    const float32Data = await decodePcm(base64);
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
