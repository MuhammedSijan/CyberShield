"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkUrlSecurityVT = checkUrlSecurityVT;
exports.checkFileHashVT = checkFileHashVT;
const firebase_functions_1 = require("firebase-functions");
const VT_TIMEOUT_MS = 10_000;
async function fetchWithTimeout(url, init, timeoutMs = VT_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...init, signal: controller.signal });
    }
    finally {
        clearTimeout(timer);
    }
}
async function checkUrlSecurityVT(url, options = {}) {
    const apiKey = process.env.VIRUSTOTAL_API_KEY;
    if (!apiKey) {
        firebase_functions_1.logger.warn("VIRUSTOTAL_API_KEY is not configured on the server.");
        return {
            success: false,
            status: "unavailable",
            summary: "VirusTotal API key not configured on server.",
            maliciousCount: 0,
            suspiciousCount: 0,
            harmlessCount: 0,
            undetectedCount: 0,
            totalEngines: 0,
            error: "VirusTotal API key not configured",
        };
    }
    try {
        const base64Url = Buffer.from(url)
            .toString("base64")
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=+$/, "");
        const response = await fetchWithTimeout(`https://www.virustotal.com/api/v3/urls/${base64Url}`, {
            method: "GET",
            headers: {
                "x-apikey": apiKey,
                Accept: "application/json",
            },
        });
        if (response.status === 404) {
            if (!options.allowSubmitIfNotFound) {
                firebase_functions_1.logger.info("VirusTotal URL record not found; automatic public submission skipped for privacy.");
                return {
                    success: false,
                    status: "not-found",
                    summary: "No prior VirusTotal report exists for this URL. Not automatically submitted to protect URL privacy.",
                    maliciousCount: 0,
                    suspiciousCount: 0,
                    harmlessCount: 0,
                    undetectedCount: 0,
                    totalEngines: 0,
                    error: "Not found in VirusTotal",
                };
            }
            firebase_functions_1.logger.info("User-authorized VirusTotal URL scan submission initiated.");
            const submitResponse = await fetchWithTimeout("https://www.virustotal.com/api/v3/urls", {
                method: "POST",
                headers: {
                    "x-apikey": apiKey,
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                body: new URLSearchParams({ url }).toString(),
            });
            if (!submitResponse.ok) {
                return {
                    success: false,
                    status: "not-found",
                    summary: "URL not in VirusTotal database and scan submission failed.",
                    maliciousCount: 0,
                    suspiciousCount: 0,
                    harmlessCount: 0,
                    undetectedCount: 0,
                    totalEngines: 0,
                    error: "Not found in VirusTotal",
                };
            }
            return {
                success: false,
                status: "not-found",
                summary: "No prior VirusTotal report; submitted for background analysis.",
                maliciousCount: 0,
                suspiciousCount: 0,
                harmlessCount: 0,
                undetectedCount: 0,
                totalEngines: 0,
                error: "New URL submitted for VirusTotal background scanning",
            };
        }
        if (!response.ok) {
            const errText = await response.text();
            firebase_functions_1.logger.error(`VirusTotal URL lookup failed: ${response.status} ${errText}`);
            return {
                success: false,
                status: "error",
                summary: `VirusTotal lookup returned HTTP ${response.status}.`,
                maliciousCount: 0,
                suspiciousCount: 0,
                harmlessCount: 0,
                undetectedCount: 0,
                totalEngines: 0,
                error: `VirusTotal HTTP ${response.status}`,
            };
        }
        const json = await response.json();
        const stats = json?.data?.attributes?.last_analysis_stats;
        const malicious = stats?.malicious ?? 0;
        const suspicious = stats?.suspicious ?? 0;
        const harmless = stats?.harmless ?? 0;
        const undetected = stats?.undetected ?? 0;
        const total = malicious + suspicious + harmless + undetected;
        return {
            success: true,
            status: "completed",
            summary: `VirusTotal checked ${total} engines: ${malicious} malicious, ${suspicious} suspicious.`,
            maliciousCount: malicious,
            suspiciousCount: suspicious,
            harmlessCount: harmless,
            undetectedCount: undetected,
            totalEngines: total,
            scanDate: json?.data?.attributes?.last_analysis_date
                ? new Date(json.data.attributes.last_analysis_date * 1000).toISOString()
                : undefined,
        };
    }
    catch (error) {
        const isTimeout = error instanceof Error && error.name === "AbortError";
        firebase_functions_1.logger.error("Error calling VirusTotal URL API:", error);
        return {
            success: false,
            status: isTimeout ? "timeout" : "error",
            summary: isTimeout ? "VirusTotal lookup timed out." : "VirusTotal lookup failed due to network error.",
            maliciousCount: 0,
            suspiciousCount: 0,
            harmlessCount: 0,
            undetectedCount: 0,
            totalEngines: 0,
            error: isTimeout ? "Request timed out" : (error instanceof Error ? error.message : "Network error"),
        };
    }
}
async function checkFileHashVT(hash) {
    const apiKey = process.env.VIRUSTOTAL_API_KEY;
    if (!apiKey) {
        return {
            success: false,
            status: "unavailable",
            summary: "VirusTotal API key not configured on server.",
            maliciousCount: 0,
            suspiciousCount: 0,
            harmlessCount: 0,
            undetectedCount: 0,
            totalEngines: 0,
            error: "VirusTotal API key not configured",
        };
    }
    try {
        const response = await fetchWithTimeout(`https://www.virustotal.com/api/v3/files/${hash}`, {
            method: "GET",
            headers: {
                "x-apikey": apiKey,
                Accept: "application/json",
            },
        });
        if (response.status === 404) {
            return {
                success: false,
                status: "not-found",
                summary: "File SHA-256 hash has no prior record in VirusTotal.",
                maliciousCount: 0,
                suspiciousCount: 0,
                harmlessCount: 0,
                undetectedCount: 0,
                totalEngines: 0,
                error: "File hash unknown to VirusTotal",
            };
        }
        if (!response.ok) {
            return {
                success: false,
                status: "error",
                summary: `VirusTotal hash lookup returned HTTP ${response.status}.`,
                maliciousCount: 0,
                suspiciousCount: 0,
                harmlessCount: 0,
                undetectedCount: 0,
                totalEngines: 0,
                error: `VirusTotal HTTP ${response.status}`,
            };
        }
        const json = await response.json();
        const stats = json?.data?.attributes?.last_analysis_stats;
        const malicious = stats?.malicious ?? 0;
        const suspicious = stats?.suspicious ?? 0;
        const harmless = stats?.harmless ?? 0;
        const undetected = stats?.undetected ?? 0;
        const total = malicious + suspicious + harmless + undetected;
        return {
            success: true,
            status: "completed",
            summary: `VirusTotal checked ${total} engines: ${malicious} malicious, ${suspicious} suspicious.`,
            maliciousCount: malicious,
            suspiciousCount: suspicious,
            harmlessCount: harmless,
            undetectedCount: undetected,
            totalEngines: total,
            scanDate: json?.data?.attributes?.last_analysis_date
                ? new Date(json.data.attributes.last_analysis_date * 1000).toISOString()
                : undefined,
        };
    }
    catch (error) {
        const isTimeout = error instanceof Error && error.name === "AbortError";
        firebase_functions_1.logger.error("Error calling VirusTotal File API:", error);
        return {
            success: false,
            status: isTimeout ? "timeout" : "error",
            summary: isTimeout ? "VirusTotal hash lookup timed out." : "VirusTotal hash lookup failed.",
            maliciousCount: 0,
            suspiciousCount: 0,
            harmlessCount: 0,
            undetectedCount: 0,
            totalEngines: 0,
            error: isTimeout ? "Request timed out" : (error instanceof Error ? error.message : "Network error"),
        };
    }
}
//# sourceMappingURL=vt.js.map