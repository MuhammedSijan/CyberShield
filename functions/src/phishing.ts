import { onCall, HttpsError } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import { callGeminiAI, parseGeminiJson, type AiExplanationPayload } from "./utils/gemini";
import { enforceRateLimit } from "./utils/rateLimit";
import { checkGoogleSafeBrowsing, checkPhishTank, checkThreatFox, checkUrlhaus } from "./providers/adapters";
import { lookupDomainIntelligence } from "./utils/urlIntel";
import type { NormalizedThreatSignal } from "./providers/types";

interface PhishingRequest {
  text: string;
  extractedUrls?: string[];
  localSummary?: {
    riskLevel: string;
    riskScore: number;
    findingTitles: string[];
  };
}

export const analyzePhishingProxy = onCall<PhishingRequest>(
  {
    region: "us-central1",
    enforceAppCheck: process.env.ENFORCE_APP_CHECK === "true",
    secrets: ["GEMINI_API_KEY"],
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentication is required to analyze phishing patterns.");
    }
    enforceRateLimit(request.auth.uid, "analyzePhishingProxy", 20, 60_000);

    const rawText = request.data?.text;
    if (!rawText || typeof rawText !== "string") {
      throw new HttpsError("invalid-argument", "A valid message text is required.");
    }

    const cleanText = rawText.trim().substring(0, 8000);
    if (!cleanText) {
      throw new HttpsError("invalid-argument", "Message content cannot be empty.");
    }

    const localFindings = Array.isArray(request.data?.localSummary?.findingTitles)
      ? request.data.localSummary.findingTitles.slice(0, 10).map((s) => String(s).slice(0, 120))
      : [];
    const localRiskLevel = String(request.data?.localSummary?.riskLevel || "Unknown").slice(0, 40);

    const extractedUrls = Array.isArray(request.data?.extractedUrls)
      ? request.data.extractedUrls
          .filter((u): u is string => typeof u === "string" && /^https?:\/\//i.test(u.trim()))
          .map((u) => u.trim().slice(0, 1024))
          .slice(0, 3)
      : [];

    logger.info(`analyzePhishingProxy triggered by ${request.auth.uid}`);

    const urlSignals: NormalizedThreatSignal[] = [];
    for (const candidateUrl of extractedUrls) {
      const domainIntel = await lookupDomainIntelligence(candidateUrl);
      if (!domainIntel.ssrfBlocked) {
        const [gsb, uh, tf, pt] = await Promise.all([
          checkGoogleSafeBrowsing(domainIntel.sanitizedUrl),
          checkUrlhaus(domainIntel.sanitizedUrl, "url"),
          checkThreatFox(domainIntel.sanitizedUrl, "url"),
          checkPhishTank(domainIntel.sanitizedUrl),
        ]);
        urlSignals.push(gsb, uh, tf, pt);
      }
    }

    const systemInstruction = `You are CyberShield ShieldAI, an expert social-engineering analyst.
Provide a clear, evidence-grounded explanation of the provided message and the deterministic indicators already detected.
Do NOT claim SPF, DKIM, or DMARC authentication was verified unless raw headers were explicitly provided and checked.
Do NOT invent indicators not supported by the message text.
Return valid JSON:
{
  "summary": "Brief factual summary of the message's social-engineering posture",
  "explanation": "Clear explanation of the manipulation tactics or benign context in the message",
  "recommendations": ["practical steps for the user"],
  "immediateActions": ["urgent actions only if phishing/scam indicators exist, else empty array"]
}`;

    const urlEvidenceBlock = urlSignals
      .filter((s) => s.status !== "not_configured" && s.status !== "unsupported")
      .map((s) => `- ${s.providerName} (${s.observedValue || "url"}): ${s.summary}`)
      .join("\n");

    const prompt = `Message Text:
"""
${cleanText}
"""

Deterministic Risk Level: ${localRiskLevel}
Deterministic Indicators: ${localFindings.join(", ") || "None"}
${urlEvidenceBlock ? `\nExtracted URL Threat Intelligence:\n${urlEvidenceBlock}` : ""}`;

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
        summary: String(parsed.summary || "Message context reviewed."),
        explanation: String(parsed.explanation || "Review the detected linguistic indicators."),
        recommendations: Array.isArray(parsed.recommendations)
          ? parsed.recommendations.slice(0, 4).map(String)
          : ["Verify the sender through an independent trusted channel."],
        immediateActions: Array.isArray(parsed.immediateActions)
          ? parsed.immediateActions.slice(0, 3).map(String)
          : [],
        source: "gemini",
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      logger.warn("Gemini unavailable in analyzePhishingProxy; returning fallback.", err);
      aiExplanation = {
        available: false,
        summary: `Local phishing check completed (${localRiskLevel}).`,
        explanation: `Detected indicators: ${localFindings.join(", ") || "No common phishing patterns matched locally."}. AI contextual explanation is currently unavailable.`,
        recommendations: [
          "Do not click unverified links or share passwords/OTP codes.",
          "Verify urgent requests through the organization's official website or phone number.",
        ],
        immediateActions: [],
        source: "fallback",
        timestamp: new Date().toISOString(),
      };
    }

    return { aiExplanation, providerSignals: urlSignals };
  }
);
