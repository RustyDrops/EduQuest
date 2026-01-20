import { GoogleGenAI } from "@google/genai";

const apiKey = "AIzaSyBS4C9JTICmm82AAfiGP2uVNDgi7nugcFQ";
const client = new GoogleGenAI({ apiKey });

const models = [
    "gemini-3-flash-preview",
    "gemini-1.5-flash-8b",
    "gemini-1.5-flash-002"
];

const prompt = "Create a lesson plan for 8th grade history about the Civil War. JSON format.";

async function benchmark() {
    console.log("Starting benchmark...");
    for (const model of models) {
        const start = Date.now();
        try {
            console.log(`Testing ${model}...`);
            await client.models.generateContent({
                model: model,
                contents: { parts: [{ text: prompt }] }
            });
            const duration = Date.now() - start;
            console.log(`${model}: ${duration}ms`);
        } catch (e) {
            console.log(`${model} failed: ${e.message}`);
        }
    }
}

benchmark();
