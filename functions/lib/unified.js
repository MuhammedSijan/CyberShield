"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeUnifiedThreatProxy = void 0;
const https_1 = require("firebase-functions/v2/https");
const firebase_functions_1 = require("firebase-functions");
const adapters_1 = require("./providers/adapters");
const urlIntel_1 = require("./utils/urlIntel");
const gemini_1 = require("./utils/gemini");
const rateLimit_1 = require("./utils/rateLimit");
exports.analyzeUnifiedThreatProxy = (0, https_1.onCall)({
    region: "us-central1",
    enforceAppCheck: process.env.ENFORCE_APP_CHECK === "true",
    secrets: ["GEMINI_API_KEY", "VIRUSTOTAL_API_KEY"],
}, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required for unified threat analysis.");
    }
    (0, rateLimit_1.enforceRateLimit)(request.auth.uid, "analyzeUnifiedThreatProxy", 15, 60_000);
    const messagePreview = String(request.data?.redactedMessagePreview || "").trim().slice(0, 4000);
    const senderDomain = String(request.data?.senderDomain || "").trim().slice(0, 253);
    const extractedUrls = Array.isArray(request.data?.extractedUrls)
        ? request.data.extractedUrls
            .filter((u) => typeof u === "string" && /^https?:\/\//i.test(u.trim()))
            .map((u) => u.trim().slice(0, 1024))
            .slice(0, 3)
        : [];
    const attachmentHashes = Array.isArray(request.data?.attachmentHashes)
        ? request.data.attachmentHashes
            .filter((h) => typeof h === "string" && /^[a-fA-F0-9]{64}$/.test(h.trim()))
            .map((h) => h.trim().toLowerCase())
            .slice(0, 2)
        : [];
    if (!messagePreview && extractedUrls.length === 0 && attachmentHashes.length === 0 && !senderDomain) {
        throw new https_1.HttpsError("invalid-argument", "At least one artifact (redacted message, URL, sender domain, or SHA-256 hash) is required.");
    }
    firebase_functions_1.logger.info(`analyzeUnifiedThreatProxy triggered by ${request.auth.uid}`);
    const allSignals = [];
    for (const targetUrl of extractedUrls) {
        const domainIntel = await (0, urlIntel_1.lookupDomainIntelligence)(targetUrl);
        const { signals } = await (0, adapters_1.runUrlMultiProviderSuite)(targetUrl, domainIntel, {
            submitIfNotFound: false,
        });
        allSignals.push(...signals);
    }
    if (senderDomain && !extractedUrls.some((u) => u.toLowerCase().includes(senderDomain.toLowerCase()))) {
        const senderIntel = await (0, urlIntel_1.lookupDomainIntelligence)(`https://${senderDomain.replace(/^https?:\/\//i, "")}/`);
        const { signals } = await (0, adapters_1.runUrlMultiProviderSuite)(senderIntel.sanitizedUrl, senderIntel, {
            submitIfNotFound: false,
        });
        allSignals.push(...signals);
    }
    for (const sha256 of attachmentHashes) {
        const { signals } = await (0, adapters_1.runFileHashMultiProviderSuite)(sha256);
        allSignals.push(...signals);
    }
    const localFindings = Array.isArray(request.data?.localSummary?.findingTitles)
        ? request.data.localSummary.findingTitles.slice(0, 12).map((s) => String(s).slice(0, 120))
        : [];
    const localRiskLevel = String(request.data?.localSummary?.riskLevel || "Unknown").slice(0, 40);
    const signalSummaryLines = allSignals
        .filter((s) => s.status !== "not_configured" && s.status !== "unsupported")
        .slice(0, 20)
        .map((s) => `- [${s.providerName} | ${s.status.toUpperCase()}] ${s.summary}`)
        .join("\n");
    const systemInstruction = `You are CyberShield ShieldAI synthesizing a Unified Threat Investigation across local rules and multi-provider intelligence.
Ground every point strictly in the observed signals. Distinguish confirmed provider hits, suspicious local patterns, unavailable providers, and conflicting evidence.
Never claim unknown artifacts are safe. Never invent findings.
Return valid JSON:
{
  "summary": "1-2 sentence synthesis across message, URL/domain, and attachment evidence",
  "explanation": "Unified analysis explaining how local cues and external provider signals relate",
  "recommendations": ["practical containment/verification steps"],
  "immediateActions": ["urgent action items only if confirmed malicious or high risk, else empty array"]
}`;
    const prompt = `Local Deterministic Verdict: ${localRiskLevel}
Local Findings: ${localFindings.join(", ") || "None"}
Sender Domain: ${senderDomain || "Not specified"}
Redacted Message Excerpt:
"""
${messagePreview || "(none)"}
"""
Multi-Provider Evidence:
${signalSummaryLines || "No active external provider signals available."}`;
    let aiExplanation;
    try {
        const raw = await (0, gemini_1.callGeminiAI)(prompt, systemInstruction, true);
        const parsed = (0, gemini_1.parseGeminiJson)(raw);
        aiExplanation = {
            available: true,
            summary: String(parsed.summary || "Unified threat correlation completed."),
            explanation: String(parsed.explanation || "Review correlated local and external findings."),
            recommendations: Array.isArray(parsed.recommendations)
                ? parsed.recommendations.slice(0, 4).map(String)
                : ["Verify communications out-of-band before clicking links or trusting attachments."],
            immediateActions: Array.isArray(parsed.immediateActions)
                ? parsed.immediateActions.slice(0, 3).map(String)
                : [],
            source: "gemini",
            timestamp: new Date().toISOString(),
        };
    }
    catch (err) {
        firebase_functions_1.logger.warn("Gemini unavailable in analyzeUnifiedThreatProxy; returning fallback.", err);
        aiExplanation = {
            available: false,
            summary: `Unified local & provider telemetry compiled (${localRiskLevel}).`,
            explanation: `Local findings: ${localFindings.join(", ") || "None"}. Multi-provider signals collected: ${allSignals.length}. ShieldAI synthesis is temporarily unavailable.`,
            recommendations: [
                "Inspect flagged URLs and sender domains using independent channels.",
                "Do not open untrusted attachments or share credentials.",
            ],
            immediateActions: [],
            source: "fallback",
            timestamp: new Date().toISOString(),
        };
    }
    return {
        providerSignals: allSignals,
        aiExplanation,
    };
});
//# sourceMappingURL=unified.js.map