import { onCall, HttpsError } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import { checkUrlSecurityVT } from "./utils/vt";
import { lookupDomainIntelligence } from "./utils/urlIntel";
import { callGeminiAI, parseGeminiJson, type AiExplanationPayload } from "./utils/gemini";
import { enforceRateLimit } from "./utils/rateLimit";

interface UrlRequest {
  url: string;
  submitIfNotFound?: boolean;
  localSummary?: {
    riskLevel: string;
    riskScore: number;
    findingTitles: string[];
  };
}

export const analyzeUrlProxy = onCall<UrlRequest>(
  {
    region: "us-central1",
    enforceAppCheck: process.env.ENFORCE_APP_CHECK === "true",
    secrets: ["GEMINI_API_KEY", "VIRUSTOTAL_API_KEY"],
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentication is required to run URL safety checks.");
    }
    enforceRateLimit(request.auth.uid, "analyzeUrlProxy", 20, 60_000);

    const url = request.data?.url?.trim();
    if (!url || typeof url !== "string" || url.length > 2048) {
      throw new HttpsError("invalid-argument", "A valid URL string under 2048 characters is required.");
    }

    const localFindings = Array.isArray(request.data?.localSummary?.findingTitles)
      ? request.data.localSummary.findingTitles.slice(0, 10).map((s) => String(s).slice(0, 120))
      : [];
    const localRiskLevel = String(request.data?.localSummary?.riskLevel || "Unknown").slice(0, 40);

    logger.info(`analyzeUrlProxy triggered by ${request.auth.uid}`);

    const domainIntel = await lookupDomainIntelligence(url);
    const vtResult = domainIntel.ssrfBlocked
      ? {
          success: false,
          status: "unavailable" as const,
          summary: domainIntel.note,
          maliciousCount: 0,
          suspiciousCount: 0,
          harmlessCount: 0,
          undetectedCount: 0,
          totalEngines: 0,
        }
      : await checkUrlSecurityVT(domainIntel.sanitizedUrl, {
          allowSubmitIfNotFound: Boolean(request.data?.submitIfNotFound),
        });

    const systemInstruction = `You are CyberShield ShieldAI, an evidence-based cybersecurity assistant.
You are ONLY explaining and summarizing deterministic URL findings and VirusTotal engine results.
Do NOT invent findings or claim a URL is completely safe if VirusTotal did not complete or returned not-found.
Return valid JSON matching this schema:
{
  "summary": "1-sentence factual summary",
  "explanation": "Concise explanation of the deterministic indicators and VirusTotal reputation status",
  "recommendations": ["2 to 3 practical user actions"],
  "immediateActions": ["urgent action only if malicious or high risk, else empty array"]
}`;

    const prompt = `Target URL (Sanitized): ${domainIntel.sanitizedUrl}
Deterministic Local Risk: ${localRiskLevel}
Local Indicators: ${localFindings.join(", ") || "None"}

VirusTotal Status: ${vtResult.status}
VirusTotal Summary: ${vtResult.summary}
Malicious: ${vtResult.maliciousCount}, Suspicious: ${vtResult.suspiciousCount}, Harmless: ${vtResult.harmlessCount}, Total Engines: ${vtResult.totalEngines}`;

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
        summary: String(parsed.summary || "URL analysis explanation ready."),
        explanation: String(parsed.explanation || vtResult.summary),
        recommendations: Array.isArray(parsed.recommendations)
          ? parsed.recommendations.slice(0, 4).map(String)
          : ["Verify the registered apex domain before entering credentials."],
        immediateActions: Array.isArray(parsed.immediateActions)
          ? parsed.immediateActions.slice(0, 3).map(String)
          : [],
        source: "gemini",
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      logger.warn("Gemini unavailable in analyzeUrlProxy; returning rule-based explanation.", err);
      aiExplanation = {
        available: false,
        summary:
          vtResult.maliciousCount > 0
            ? `VirusTotal flagged this URL across ${vtResult.maliciousCount} engine(s).`
            : `Local inspection completed (${localRiskLevel}). ${vtResult.summary}`,
        explanation: `Deterministic findings: ${localFindings.join(", ") || "None"}. External lookup status: ${vtResult.summary}`,
        recommendations:
          vtResult.maliciousCount > 0
            ? ["Do not visit this URL or submit credentials.", "Close any open tab pointing to this address."]
            : ["Verify the domain owner independently; missing threat matches do not guarantee safety."],
        immediateActions: vtResult.maliciousCount > 0 ? ["Avoid interacting with this URL immediately."] : [],
        source: "fallback",
        timestamp: new Date().toISOString(),
      };
    }

    return { vtResult, domainIntel, aiExplanation };
  }
);
