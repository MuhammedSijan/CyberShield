import { logger } from "firebase-functions";

export interface AiExplanationPayload {
  available: boolean;
  summary: string;
  explanation: string;
  recommendations: string[];
  immediateActions: string[];
  source: "gemini" | "fallback";
  timestamp: string;
}

/**
 * Safely parses JSON returned by Gemini, stripping accidental markdown fences if present.
 */
export function parseGeminiJson<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

export async function callGeminiAI(
  prompt: string,
  systemInstruction?: string,
  forceJson = true
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    logger.error("GEMINI_API_KEY is not configured on the server.");
    throw new Error("Gemini AI API key not configured on server.");
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  const requestBody: Record<string, unknown> = {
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
        logger.error(`Gemini API returned error ${response.status}: ${errText}`);

        if ((response.status === 429 || response.status >= 500) && retries > 0) {
          retries--;
          await new Promise((resolve) => setTimeout(resolve, delay));
          delay *= 2;
          continue;
        }
        throw new Error(`Gemini API returned status ${response.status}`);
      }

      const json = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const textResponse = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!textResponse) {
        throw new Error("Empty content parts in Gemini response");
      }

      return textResponse;
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        logger.error("Gemini API call timed out.");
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
