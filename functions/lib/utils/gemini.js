"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseGeminiJson = parseGeminiJson;
exports.callGeminiAI = callGeminiAI;
const firebase_functions_1 = require("firebase-functions");
/**
 * Safely parses JSON returned by Gemini, stripping accidental markdown fences if present.
 */
function parseGeminiJson(rawText) {
    const cleaned = rawText
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
    return JSON.parse(cleaned);
}
async function callGeminiAI(prompt, systemInstruction, forceJson = true) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        firebase_functions_1.logger.error("GEMINI_API_KEY is not configured on the server.");
        throw new Error("Gemini AI API key not configured on server.");
    }
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
    const requestBody = {
        contents: [
            {
                parts: [{ text: prompt }],
            },
        ],
        generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 2048,
            ...(forceJson ? { responseMimeType: "application/json" } : {}),
        },
    };
    if (systemInstruction) {
        requestBody.systemInstruction = {
            parts: [{ text: systemInstruction }],
        };
    }
    let retries = 1;
    let delay = 800;
    while (retries >= 0) {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 14_000);
            const response = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
                signal: controller.signal,
            });
            clearTimeout(timeoutId);
            if (!response.ok) {
                const errText = await response.text();
                firebase_functions_1.logger.error(`Gemini API returned error ${response.status}: ${errText}`);
                if ((response.status === 429 || response.status >= 500) && retries > 0) {
                    retries--;
                    await new Promise((resolve) => setTimeout(resolve, delay));
                    delay *= 2;
                    continue;
                }
                throw new Error(`Gemini API returned status ${response.status}`);
            }
            const json = (await response.json());
            const textResponse = json?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!textResponse) {
                throw new Error("Empty content parts in Gemini response");
            }
            return textResponse;
        }
        catch (err) {
            if (err instanceof Error && err.name === "AbortError") {
                firebase_functions_1.logger.error("Gemini API call timed out.");
                throw new Error("AI intelligence request timed out.");
            }
            if (retries > 0) {
                retries--;
                await new Promise((resolve) => setTimeout(resolve, delay));
                delay *= 2;
                continue;
            }
            throw err;
        }
    }
    throw new Error("Failed to contact Gemini AI engine");
}
//# sourceMappingURL=gemini.js.map