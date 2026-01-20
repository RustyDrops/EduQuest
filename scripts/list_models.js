import { GoogleGenAI } from "@google/genai";

const apiKey = "AIzaSyBS4C9JTICmm82AAfiGP2uVNDgi7nugcFQ";
const client = new GoogleGenAI({ apiKey });

async function list() {
    try {
        const response = await client.models.list();
        console.log("Available Models:");
        if (Array.isArray(response)) {
            response.forEach(m => {
                if (m.name.includes("gemini-1.5")) console.log(m.name);
            });
        } else if (response.models) {
            response.models.forEach(m => {
                if (m.name.includes("gemini-1.5")) console.log(m.name);
            });
        } else {
            console.log(JSON.stringify(response, null, 2));
        }
    } catch (err) {
        console.error("Error listing models:", err);
    }
}

list();
