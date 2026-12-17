import { onCall, HttpsError } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import { lookupDomainIntelligence, sanitizeUrlForExternal } from "./utils/urlIntel";
import { runUrlMultiProviderSuite } from "./providers/adapters";
import type { NormalizedThreatSignal } from "./providers/types";
import { callGeminiAI, parseGeminiJson, type AiExplanationPayload } from "./utils/gemini";
import { enforceRateLimit } from "./utils/rateLimit";

interface QrRequest {
  content: string;
  submitIfNotFound?: boolean;
  localSummary?: {
    riskLevel: string;
    findingTitles: string[];
  };
}

export const analyzeQrProxy = onCall<QrRequest>(
  {
    region: "us-central1",
    enforceAppCheck: process.env.ENFORCE_APP_CHECK === "true",
    secrets: ["GEMINI_API_KEY", "VIRUSTOTAL_API_KEY"],
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentication is required to run QR Code checks.");
    }
    enforceRateLimit(request.auth.uid, "analyzeQrProxy", 20, 60_000);

    const content = request.data?.content?.trim();
    if (!content || typeof content !== "string" || content.length > 4096) {
      throw new HttpsError("invalid-argument", "A valid QR code payload under 4096 characters is required.");
    }

    const isUrl = /^https?:\/\//i.test(content);
    const localFindings = Array.isArray(request.data?.localSummary?.findingTitles)
      ? request.data.localSummary.findingTitles.slice(0, 10).map((s) => String(s).slice(0, 120))
      : [];

    logger.info(`analyzeQrProxy triggered by ${request.auth.uid}`);

    const safeUrl = isUrl ? sanitizeUrlForExternal(content) : content;
    const domainIntel = isUrl ? await lookupDomainIntelligence(safeUrl) : undefined;
    let providerSignals: NormalizedThreatSignal[] = [];
    let vtResult;
    if (isUrl && domainIntel) {
      const suite = await runUrlMultiProviderSuite(domainIntel.sanitizedUrl, domainIntel, {
        submitIfNotFound: Boolean(request.data?.submitIfNotFound),
      });
      vtResult = suite.vtResult;
      providerSignals = suite.signals;
    } else {
      vtResult = {
        success: false,
        status: "unavailable" as const,
        summary: "Not applicable for non-URL QR payload.",
        maliciousCount: 0,
        suspiciousCount: 0,
        harmlessCount: 0,
        undetectedCount: 0,
        totalEngines: 0,
      };
    }

    const systemInstruction = `You are CyberShield ShieldAI, explaining decoded QR code safety findings.
Do NOT invent findings or override the deterministic risk score.
Return valid JSON:
{
  "summary": "Brief factual summary of the QR payload",
  "explanation": "Explanation of risks associated with this QR payload type and any detected indicators",
  "recommendations": ["practical user recommendations"],
  "immediateActions": ["urgent actions only if malicious, else empty array"]
}`;

    const prompt = `Decoded QR Content Preview (Sanitized): "${safeUrl.slice(0, 300)}"
Is Web URL: ${isUrl ? "Yes" : "No"}
Local Indicators: ${localFindings.join(", ") || "None"}
${isUrl ? `VirusTotal Status: ${vtResult.status} (${vtResult.maliciousCount} malicious / ${vtResult.totalEngines} engines)` : "Static non-URL QR payload."}`;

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
        summary: String(parsed.summary || "QR payload analyzed."),
        explanation: String(parsed.explanation || vtResult.summary),
        recommendations: Array.isArray(parsed.recommendations)
          ? parsed.recommendations.slice(0, 4).map(String)
          : ["Inspect decoded destinations before opening."],
        immediateActions: Array.isArray(parsed.immediateActions)
          ? parsed.immediateActions.slice(0, 3).map(String)
          : [],
        source: "gemini",
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      logger.warn("Gemini unavailable in analyzeQrProxy; returning fallback.", err);
      aiExplanation = {
        available: false,
        summary: isUrl ? "QR destination URL inspected." : "Non-URL QR payload decoded locally.",
        explanation: `Local indicators: ${localFindings.join(", ") || "None"}. ${isUrl ? vtResult.summary : ""}`,
        recommendations: [
          "Always verify the destination domain or Wi-Fi/wallet details before acting on a scanned QR code.",
        ],
        immediateActions: vtResult.maliciousCount > 0 ? ["Do not open the decoded QR link."] : [],
        source: "fallback",
        timestamp: new Date().toISOString(),
      };
    }

    return { vtResult, domainIntel, providerSignals, aiExplanation };
  }
);
