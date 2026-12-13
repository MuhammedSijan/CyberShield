import { onCall, HttpsError } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import { callGeminiAI, parseGeminiJson } from "./utils/gemini";
import { enforceRateLimit } from "./utils/rateLimit";

interface ChatMessage {
  role: "user" | "model";
  text: string;
}

interface ScanContextPayload {
  toolName: string;
  inputSummary: string;
  riskLevel: string;
  riskScore: number;
  findings: Array<{ title: string; severity: string; description: string }>;
  externalVerificationStatus?: string;
  analysisLimitations?: string[];
}

interface AssistantRequest {
  question: string;
  chatHistory?: ChatMessage[];
  selectedScan?: ScanContextPayload | null;
  scanStats?: {
    totalScans: number;
    highRiskCount: number;
    suspiciousCount: number;
  };
}

export const shieldAssistantProxy = onCall<AssistantRequest>(
  {
    region: "us-central1",
    enforceAppCheck: process.env.ENFORCE_APP_CHECK === "true",
    secrets: ["GEMINI_API_KEY"],
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentication is required to use ShieldAI.");
    }
    enforceRateLimit(request.auth.uid, "shieldAssistantProxy", 25, 60_000);

    const question = request.data?.question?.trim();
    if (!question || typeof question !== "string" || question.length > 2048) {
      throw new HttpsError("invalid-argument", "A valid question under 2048 characters is required.");
    }

    const chatHistory = Array.isArray(request.data?.chatHistory)
      ? request.data.chatHistory.slice(-8).map((m) => ({
          role: m.role === "user" ? "user" : "model",
          text: String(m.text || "").slice(0, 1200),
        }))
      : [];

    const selectedScan = request.data?.selectedScan;
    const scanStats = request.data?.scanStats;

    logger.info(`shieldAssistantProxy triggered by ${request.auth.uid}`);

    const systemInstruction = `You are ShieldAI, the cybersecurity assistant inside CyberShield.
Rules:
1. Ground explanations strictly in cybersecurity best practices and the scan findings/context provided.
2. NEVER invent scan findings or claim an unverified URL/file is guaranteed safe.
3. NEVER override the deterministic risk engine's risk level or risk score.
4. NEVER ask users to paste raw passwords or live private API keys.
5. Return valid JSON matching this exact schema:
{
  "answer": "Clear, helpful markdown response answering the user's question",
  "indicators": ["key concepts or scan indicators referenced"],
  "recommendations": ["practical, actionable precautions"],
  "immediateActions": ["urgent remediation steps only if relevant to an active threat, else empty array"]
}`;

    const scanContextText = selectedScan
      ? `Selected Scan Context:
- Tool: ${String(selectedScan.toolName).slice(0, 60)}
- Target Summary: ${String(selectedScan.inputSummary).slice(0, 140)}
- Deterministic Risk Level: ${String(selectedScan.riskLevel).slice(0, 40)} (${Number(selectedScan.riskScore ?? 0)}/100)
- External Lookup: ${String(selectedScan.externalVerificationStatus || "N/A").slice(0, 140)}
- Findings:
${(selectedScan.findings || [])
  .slice(0, 8)
  .map((f) => `  * [${String(f.severity).toUpperCase()}] ${String(f.title)}: ${String(f.description).slice(0, 180)}`)
  .join("\n")}`
      : `User Scan Overview: ${Number(scanStats?.totalScans ?? 0)} total scans (${Number(scanStats?.highRiskCount ?? 0)} high-risk/malicious, ${Number(scanStats?.suspiciousCount ?? 0)} suspicious).`;

    const historyText = chatHistory
      .map((m) => `${m.role === "user" ? "User" : "ShieldAI"}: ${m.text}`)
      .join("\n\n");

    const prompt = `${scanContextText}

${historyText ? `Recent Conversation:\n${historyText}\n\n` : ""}User Question: "${question}"`;

    try {
      const raw = await callGeminiAI(prompt, systemInstruction, true);
      const parsed = parseGeminiJson<{
        answer?: string;
        indicators?: string[];
        recommendations?: string[];
        immediateActions?: string[];
      }>(raw);

      if (!parsed.answer || typeof parsed.answer !== "string") {
        throw new Error("Invalid ShieldAI JSON response: missing answer");
      }

      return {
        available: true,
        source: "gemini",
        answer: parsed.answer,
        indicators: Array.isArray(parsed.indicators) ? parsed.indicators.slice(0, 6).map(String) : [],
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.slice(0, 5).map(String) : [],
        immediateActions: Array.isArray(parsed.immediateActions) ? parsed.immediateActions.slice(0, 4).map(String) : [],
      };
    } catch (err) {
      logger.warn("ShieldAI provider call failed; returning deterministic fallback.", err);

      const fallbackAnswer = selectedScan
        ? `**Deterministic Summary for ${selectedScan.toolName}:**\n\n- **Risk Assessment:** ${selectedScan.riskLevel} (${selectedScan.riskScore}/100)\n- **Target:** \`${selectedScan.inputSummary}\`\n- **External Status:** ${selectedScan.externalVerificationStatus || 'Local analysis'}\n\n${
            selectedScan.findings.length > 0
              ? `**Detected Findings:**\n${selectedScan.findings
                  .slice(0, 5)
                  .map((f) => `- **[${f.severity.toUpperCase()}] ${f.title}:** ${f.description}`)
                  .join('\n')}`
              : 'No threat indicators were triggered during local inspection.'
          }\n\nShieldAI is temporarily unavailable. Please try again shortly. CyberShield's security analysis tools remain operational.`
        : `ShieldAI is temporarily unavailable. Please try again shortly.\n\nCyberShield's security analysis tools remain operational.`;

      return {
        available: false,
        source: "fallback",
        answer: fallbackAnswer,
        indicators: selectedScan
          ? selectedScan.findings.slice(0, 4).map((f) => f.title)
          : ["ShieldAI temporarily unavailable"],
        recommendations: selectedScan
          ? [
              "Review the deterministic findings and limitations shown in your scan report.",
              "Try asking ShieldAI again shortly once service connectivity recovers.",
            ]
          : [
              "Try asking ShieldAI again shortly.",
              "Continue using URL Analyzer, Phishing Detector, QR Safety Checker, File Analyzer, Password tools, and Secret Detector.",
            ],
        immediateActions: [],
      };
    }
  }
);
