import { onCall, HttpsError } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import { runFileHashMultiProviderSuite } from "./providers/adapters";
import { callGeminiAI, parseGeminiJson, type AiExplanationPayload } from "./utils/gemini";
import { enforceRateLimit } from "./utils/rateLimit";

interface FileRequest {
  name: string;
  extension: string;
  mimeType: string;
  size: number;
  hash: string;
  localSummary?: {
    riskLevel: string;
    findingTitles: string[];
  };
}

export const analyzeFileProxy = onCall<FileRequest>(
  {
    region: "us-central1",
    enforceAppCheck: process.env.ENFORCE_APP_CHECK === "true",
    secrets: ["GEMINI_API_KEY", "VIRUSTOTAL_API_KEY"],
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentication is required to run file safety audits.");
    }
    enforceRateLimit(request.auth.uid, "analyzeFileProxy", 20, 60_000);

    const name = request.data?.name?.trim() || "";
    const extension = request.data?.extension?.trim() || "";
    const mimeType = request.data?.mimeType?.trim() || "";
    const size = Number(request.data?.size || 0);
    const hash = request.data?.hash?.trim() || "";

    if (!name || typeof name !== "string" || name.length > 512) {
      throw new HttpsError("invalid-argument", "A valid file name under 512 characters is required.");
    }
    if (!hash || typeof hash !== "string" || !/^[a-fA-F0-9]{64}$/.test(hash)) {
      throw new HttpsError("invalid-argument", "A valid SHA-256 checksum hash is required.");
    }

    const localFindings = Array.isArray(request.data?.localSummary?.findingTitles)
      ? request.data.localSummary.findingTitles.slice(0, 12).map((s) => String(s).slice(0, 120))
      : [];
    const localRiskLevel = String(request.data?.localSummary?.riskLevel || "Unknown").slice(0, 40);

    logger.info(`analyzeFileProxy triggered by ${request.auth.uid} for hash ${hash.slice(0, 12)}...`);

    const { vtResult, signals: providerSignals } = await runFileHashMultiProviderSuite(hash);
    const activeProviderLines = providerSignals
      .filter((s) => s.status !== "not_configured" && s.status !== "unsupported")
      .map((s) => `- ${s.providerName} [${s.status}]: ${s.summary}`)
      .join("\n");

    const systemInstruction = `You are CyberShield ShieldAI, explaining local file forensics and VirusTotal SHA-256 hash lookup results.
Never claim full antivirus scanning or dynamic sandboxing was performed.
Never claim an unknown file hash is verified safe.
Return valid JSON:
{
  "summary": "1-sentence factual summary",
  "explanation": "Explanation of local structural findings and VirusTotal hash lookup status",
  "recommendations": ["practical handling recommendations"],
  "immediateActions": ["urgent actions only if malicious/high risk, else empty array"]
}`;

    const prompt = `File Metadata:
- Name: ${name}
- Extension: ${extension || "none"}
- MIME: ${mimeType || "unknown"}
- Size: ${size} bytes
- SHA-256: ${hash}
- Local Risk Level: ${localRiskLevel}
- Local Findings: ${localFindings.join(", ") || "None"}

External Hash Telemetry:
${activeProviderLines || vtResult.summary}`;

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
        summary: String(parsed.summary || "File metadata and hash lookup summarized."),
        explanation: String(parsed.explanation || vtResult.summary),
        recommendations: Array.isArray(parsed.recommendations)
          ? parsed.recommendations.slice(0, 4).map(String)
          : ["Verify file origin and scan with endpoint antivirus before execution."],
        immediateActions: Array.isArray(parsed.immediateActions)
          ? parsed.immediateActions.slice(0, 3).map(String)
          : [],
        source: "gemini",
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      logger.warn("Gemini unavailable in analyzeFileProxy; returning fallback.", err);
      aiExplanation = {
        available: false,
        summary:
          vtResult.maliciousCount > 0
            ? `VirusTotal matched this file hash as malicious (${vtResult.maliciousCount} engines).`
            : `Local file audit (${localRiskLevel}). ${vtResult.summary}`,
        explanation: `Local findings: ${localFindings.join(", ") || "None"}. VirusTotal status: ${vtResult.summary}`,
        recommendations:
          vtResult.maliciousCount > 0
            ? ["Do not execute or open this file.", "Delete the file immediately."]
            : ["Remember that local header inspection and hash lookup do not replace full endpoint antivirus scanning."],
        immediateActions: vtResult.maliciousCount > 0 ? ["Delete this file immediately."] : [],
        source: "fallback",
        timestamp: new Date().toISOString(),
      };
    }

    return { vtResult, providerSignals, aiExplanation };
  }
);
