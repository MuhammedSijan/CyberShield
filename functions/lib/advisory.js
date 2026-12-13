"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.securityAdvisoryProxy = void 0;
const https_1 = require("firebase-functions/v2/https");
const firebase_functions_1 = require("firebase-functions");
const gemini_1 = require("./utils/gemini");
const rateLimit_1 = require("./utils/rateLimit");
exports.securityAdvisoryProxy = (0, https_1.onCall)({
    region: "us-central1",
    enforceAppCheck: process.env.ENFORCE_APP_CHECK === "true",
    secrets: ["GEMINI_API_KEY"],
}, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required to view security briefings.");
    }
    (0, rateLimit_1.enforceRateLimit)(request.auth.uid, "securityAdvisoryProxy", 15, 60_000);
    const rawScans = request.data?.scans;
    if (!Array.isArray(rawScans)) {
        throw new https_1.HttpsError("invalid-argument", "Scans parameter must be an array.");
    }
    const scansList = rawScans.slice(0, 15).map((s) => ({
        toolName: String(s.toolName || "Scanner").slice(0, 60),
        inputSummary: String(s.inputSummary || "Redacted").slice(0, 120),
        riskLevel: String(s.riskLevel || "Unknown").slice(0, 40),
        riskScore: Number(s.riskScore ?? 0),
    }));
    if (scansList.length === 0) {
        return {
            available: true,
            summary: "No scans recorded yet.",
            explanation: "Run your first security analysis in the Security Hub to generate a personalized posture summary based on real findings.",
            indicators: [],
            recommendations: ["Inspect a URL, message, file, or configuration snippet from the Security Hub."],
            source: "fallback",
            timestamp: new Date().toISOString(),
        };
    }
    const highRisk = scansList.filter((s) => s.riskLevel === "High risk" || s.riskLevel === "Confirmed malicious");
    const suspicious = scansList.filter((s) => s.riskLevel === "Suspicious");
    const systemInstruction = `You are CyberShield ShieldAI, summarizing the user's real scan history.
Never fabricate scans or invent artificial security scores. Only reference the scan summaries provided.
Return valid JSON:
{
  "summary": "Brief factual overview of recent scan outcomes",
  "explanation": "Clear summary highlighting patterns in recent findings",
  "indicators": ["specific high-risk or suspicious items observed in history"],
  "recommendations": ["top 3 concrete actions based on the observed scans"]
}`;
    const prompt = `Recent Completed Scans (${scansList.length} total, ${highRisk.length} high-risk/malicious, ${suspicious.length} suspicious):
${scansList.map((s, i) => `${i + 1}. ${s.toolName} | Target: ${s.inputSummary} | Risk: ${s.riskLevel} (${s.riskScore}/100)`).join("\n")}`;
    try {
        const raw = await (0, gemini_1.callGeminiAI)(prompt, systemInstruction, true);
        const parsed = (0, gemini_1.parseGeminiJson)(raw);
        return {
            available: true,
            summary: String(parsed.summary || "Recent scan telemetry summarized."),
            explanation: String(parsed.explanation || "Review your recent scan findings below."),
            indicators: Array.isArray(parsed.indicators) ? parsed.indicators.slice(0, 5).map(String) : [],
            recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.slice(0, 4).map(String) : [],
            source: "gemini",
            timestamp: new Date().toISOString(),
        };
    }
    catch (err) {
        firebase_functions_1.logger.warn("Gemini unavailable in securityAdvisoryProxy; returning rule-based summary.", err);
        return {
            available: false,
            summary: highRisk.length > 0
                ? `${highRisk.length} high-risk or malicious item(s) detected in recent scans.`
                : suspicious.length > 0
                    ? `${suspicious.length} suspicious item(s) require review.`
                    : `All ${scansList.length} recent scan(s) showed low or no obvious local risk.`,
            explanation: `Summary derived deterministically from ${scansList.length} recorded scan(s). AI summarization is temporarily unavailable.`,
            indicators: highRisk
                .concat(suspicious)
                .slice(0, 5)
                .map((s) => `${s.toolName}: ${s.inputSummary} (${s.riskLevel})`),
            recommendations: highRisk.length > 0
                ? ["Review high-risk reports and complete recommended remediations immediately."]
                : ["Continue inspecting unfamiliar links, files, and messages before trusting them."],
            source: "fallback",
            timestamp: new Date().toISOString(),
        };
    }
});
//# sourceMappingURL=advisory.js.map