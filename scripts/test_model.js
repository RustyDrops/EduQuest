import { GoogleGenAI } from "@google/genai";

const apiKey = "AIzaSyBS4C9JTICmm82AAfiGP2uVNDgi7nugcFQ";
const client = new GoogleGenAI({ apiKey });

const candidates = [
    "gemini-3-flash-preview",
    "gemini-2.0-flash-exp", // Verify our current fallback is still good
];

async function test() {
    for (const model of candidates) {
        console.log(`Testing ${model}...`);
        try {
            await client.models.generateContent({
                model: model,
                contents: { parts: [{ text: "Hello" }] }
            });
            console.log(`SUCCESS: ${model} exists!`);
            return;
        } catch (err) {
            if (err.message && err.message.includes("404")) {
                console.log(`Failed: ${model} (404 Not Found)`);
            } else {
                console.log(`Error with ${model}: ${err.message}`);
                // If it's not a 404, it might be valid but some other error
                if (!err.message.includes("not found")) {
                    console.log(`POTENTIAL MATCH: ${model} (Error was not 404)`);
                }
            }
        }
    }
    console.log("No candidates found.");
}

test();
