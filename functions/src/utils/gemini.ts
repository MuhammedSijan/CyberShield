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

const DEFAULT_MODEL = "gemini-2.5-flash";

export function getConfiguredAiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  return configured || DEFAULT_MODEL;
}

class AiProviderError extends Error {
  readonly status?: number;
  readonly retryable: boolean;

  constructor(message: string, retryable: boolean, status?: number) {
    super(message);
    this.name = "AiProviderError";
    this.retryable = retryable;
    this.status = status;
  }
}

/**
 * Safely parses JSON returned by the AI model, stripping accidental markdown fences
 * or surrounding explanatory prose if present.
 */
export function parseGeminiJson<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const startIdx = cleaned.indexOf("{");
    const endIdx = cleaned.lastIndexOf("}");
    if (startIdx >= 0 && endIdx > startIdx) {
      return JSON.parse(cleaned.slice(startIdx, endIdx + 1)) as T;
    }
    throw new Error("Unable to parse structured JSON from AI response.");
  }
}

export async function callGeminiAI(
  prompt: string,
  systemInstruction?: string,
  forceJson = true
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    logger.error("Backend AI API key secret is not configured.");
    throw new AiProviderError("AI service secret not configured on server.", false);
  }

  const model = getConfiguredAiModel();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const generationConfig: Record<string, unknown> = {
    temperature: 0.2,
    maxOutputTokens: 2048,
    ...(forceJson ? { responseMimeType: "application/json" } : {}),
  };

  if (model.includes("2.5")) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const requestBody: Record<string, unknown> = {
    contents: [
      {
        parts: [{ text: prompt }],
      },
    ],
    generationConfig,
  };

  if (systemInstruction) {
    requestBody.systemInstruction = {
      parts: [{ text: systemInstruction }],
    };
  }

  const maxRetries = 2;
  let attempt = 0;
  let delayMs = 700;

  while (attempt <= maxRetries) {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const controller = new AbortController();
      timeoutId = setTimeout(() => controller.abort(), 18_000);

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errBody = await response.text().catch(() => "");
        const safeSnippet = errBody.slice(0, 240).replace(/key=[^&\s"]+/gi, "key=[REDACTED]");
        logger.error(`AI provider error status=${response.status} model=${model}: ${safeSnippet}`);

        const isTransient = response.status === 429 || response.status >= 500;
        throw new AiProviderError(
          `AI provider returned status ${response.status}`,
          isTransient,
          response.status
        );
      }

      const json = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };

      const parts = json?.candidates?.[0]?.content?.parts || [];
      const textResponse = parts
        .filter((part) => !part.thought && typeof part.text === "string")
        .map((part) => part.text || "")
        .join("")
        .trim();

      if (!textResponse) {
        throw new AiProviderError("Empty response content from AI provider.", true);
      }

      return textResponse;
    } catch (err: unknown) {
      if (timeoutId) clearTimeout(timeoutId);

      const isTimeout = err instanceof Error && err.name === "AbortError";
      const isRetryable =
        isTimeout ||
        (err instanceof AiProviderError ? err.retryable : true);

      if (isTimeout) {
        logger.warn(`AI provider call timed out (attempt ${attempt + 1}/${maxRetries + 1}).`);
      }

      if (!isRetryable || attempt >= maxRetries) {
        throw err instanceof Error ? err : new Error("AI provider call failed");
      }

      const jitter = Math.floor(Math.random() * 200);
      await new Promise((resolve) => setTimeout(resolve, delayMs + jitter));
      delayMs *= 2;
      attempt += 1;
    }
  }

  throw new Error("Failed to contact AI service");
}
