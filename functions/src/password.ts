import { onCall, HttpsError } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import { callGeminiAI, parseGeminiJson, type AiExplanationPayload } from "./utils/gemini";
import { enforceRateLimit } from "./utils/rateLimit";

interface PasswordMetadataRequest {
  length: number;
  entropyBits?: number;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumbers: boolean;
  hasSymbols: boolean;
  riskScore: number;
  riskLevel: string;
  noRepeats: boolean;
  noCommonWords: boolean;
}

export const explainPasswordProxy = onCall<PasswordMetadataRequest & { password?: unknown }>(
  {
    region: "us-central1",
    enforceAppCheck: process.env.ENFORCE_APP_CHECK === "true",
    secrets: ["GEMINI_API_KEY"],
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }
    enforceRateLimit(request.auth.uid, "explainPasswordProxy", 20, 60_000);

    // Strictly reject if a client ever accidentally attempts to send raw password text
    if ("password" in (request.data || {}) && request.data.password !== undefined) {
      throw new HttpsError("invalid-argument", "Raw passwords must never be transmitted to backend functions.");
    }

    const length = Number(request.data?.length || 0);
    if (length <= 0 || length > 500) {
      throw new HttpsError("invalid-argument", "Invalid password length metadata.");
    }

    const entropyBits = Number(request.data?.entropyBits || 0);
    const riskScore = Number(request.data?.riskScore || 0);
    const riskLevel = String(request.data?.riskLevel || "Unknown").slice(0, 40);
    const hasUppercase = Boolean(request.data?.hasUppercase);
    const hasLowercase = Boolean(request.data?.hasLowercase);
    const hasNumbers = Boolean(request.data?.hasNumbers);
    const hasSymbols = Boolean(request.data?.hasSymbols);
    const noRepeats = Boolean(request.data?.noRepeats);
    const noCommonWords = Boolean(request.data?.noCommonWords);

    logger.info(`explainPasswordProxy triggered by ${request.auth.uid} (metadata only, length=${length})`);

    const systemInstruction = `You are CyberShield ShieldAI, an identity security advisor.
Analyze ONLY the non-sensitive password metadata metrics provided (never request the password itself).
Return valid JSON:
{
  "summary": "Brief assessment of the password metadata profile",
  "explanation": "Why length, entropy, and pattern checks matter for brute-force resistance",
  "recommendations": ["practical hardening tips"],
  "immediateActions": ["urgent action if weak/high risk, else empty array"]
}`;

    const prompt = `Password Metadata Profile (no raw characters):
- Length: ${length}
- Estimated Entropy: ${entropyBits} bits
- Deterministic Risk Level: ${riskLevel} (riskScore ${riskScore}/100)
- Uppercase: ${hasUppercase}, Lowercase: ${hasLowercase}, Numbers: ${hasNumbers}, Symbols: ${hasSymbols}
- No Repeated Patterns: ${noRepeats}, No Common Words: ${noCommonWords}`;

    let aiExplanation: AiExplanationPayload;
    try {
      const raw = await callGeminiAI(prompt, systemInstruction, true);
      const parsed = parseGeminiJson<{
        summary?: string;
        explanation?: string;
        recommendations?: string[];
        immediateActions?: string[];
      }>(raw);

      aiExplanation = {
        available: true,
        summary: String(parsed.summary || "Password complexity profile evaluated."),
        explanation: String(parsed.explanation || "Longer random passphrases increase offline brute-force resistance."),
        recommendations: Array.isArray(parsed.recommendations)
          ? parsed.recommendations.slice(0, 4).map(String)
          : ["Use a unique 16+ character passphrase stored in a password manager."],
        immediateActions: Array.isArray(parsed.immediateActions)
          ? parsed.immediateActions.slice(0, 3).map(String)
          : [],
        source: "gemini",
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      logger.warn("Gemini unavailable in explainPasswordProxy; returning fallback.", err);
      aiExplanation = {
        available: false,
        summary: `Password metadata evaluated locally (${riskLevel}).`,
        explanation: `Evaluated ${length} characters (~${entropyBits} bits entropy) strictly in browser memory.`,
        recommendations: [
          "Use unique passwords for every service and enable two-factor authentication.",
        ],
        immediateActions: riskScore >= 70 ? ["Rotate this password where currently used."] : [],
        source: "fallback",
        timestamp: new Date().toISOString(),
      };
    }

    return { aiExplanation };
  }
);
