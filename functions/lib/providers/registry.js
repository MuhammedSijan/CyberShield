"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PROVIDER_REGISTRY = exports.virusTotalApiKeySecret = exports.geminiApiKeySecret = void 0;
exports.readProviderSecret = readProviderSecret;
exports.isProviderEnabled = isProviderEnabled;
exports.getProviderStatus = getProviderStatus;
exports.getAllProviderStatuses = getAllProviderStatuses;
const params_1 = require("firebase-functions/params");
// Primary secrets bound to existing Functions endpoints.
// Optional expansion secrets use readProviderSecret() so deployments succeed cleanly even when unset.
exports.geminiApiKeySecret = (0, params_1.defineSecret)("GEMINI_API_KEY");
exports.virusTotalApiKeySecret = (0, params_1.defineSecret)("VIRUSTOTAL_API_KEY");
exports.PROVIDER_REGISTRY = {
    virustotal: {
        id: "virustotal",
        displayName: "VirusTotal v3",
        supportedTypes: ["url", "domain", "ip", "file_hash"],
        requiresCredentials: true,
        secretName: "VIRUSTOTAL_API_KEY",
        disableEnvFlag: "CYBERSHIELD_DISABLE_VIRUSTOTAL",
        consentRequired: true,
        executionScope: "backend",
        timeoutMs: 10_000,
        cacheTtlSeconds: 600,
        rateLimitNote: "Public API: 4 req/min, 500 req/day.",
        attributionNote: "VirusTotal telemetry summarizes multi-engine consensus without claiming undetected artifacts are safe.",
    },
    google_safe_browsing: {
        id: "google_safe_browsing",
        displayName: "Google Safe Browsing v4",
        supportedTypes: ["url"],
        requiresCredentials: true,
        secretName: "GOOGLE_SAFE_BROWSING_API_KEY",
        disableEnvFlag: "CYBERSHIELD_DISABLE_SAFE_BROWSING",
        consentRequired: true,
        executionScope: "backend",
        timeoutMs: 5_000,
        cacheTtlSeconds: 300,
        rateLimitNote: "Standard Lookup API v4 non-commercial quota limits; use Google Web Risk for commercial workloads.",
        attributionNote: "Threat advisory lists courtesy of Google Safe Browsing (absence from lists is not proof of safety).",
    },
    urlhaus: {
        id: "urlhaus",
        displayName: "abuse.ch URLhaus",
        supportedTypes: ["url", "file_hash"],
        requiresCredentials: true,
        secretName: "URLHAUS_AUTH_KEY",
        disableEnvFlag: "CYBERSHIELD_DISABLE_URLHAUS",
        consentRequired: true,
        executionScope: "backend",
        timeoutMs: 5_000,
        cacheTtlSeconds: 600,
        rateLimitNote: "Free Auth-Key required via abuse.ch Authentication Portal; focused on malware distribution URLs.",
        attributionNote: "Data sourced from abuse.ch URLhaus (covers malware distribution rather than general phishing).",
    },
    threatfox: {
        id: "threatfox",
        displayName: "abuse.ch ThreatFox",
        supportedTypes: ["url", "domain", "ip", "file_hash"],
        requiresCredentials: true,
        secretName: "THREATFOX_AUTH_KEY",
        disableEnvFlag: "CYBERSHIELD_DISABLE_THREATFOX",
        consentRequired: true,
        executionScope: "backend",
        timeoutMs: 5_000,
        cacheTtlSeconds: 600,
        rateLimitNote: "Free Auth-Key required via abuse.ch Authentication Portal; read-only IOC lookup.",
        attributionNote: "Malware IOC intelligence from abuse.ch ThreatFox.",
    },
    phishtank: {
        id: "phishtank",
        displayName: "PhishTank",
        supportedTypes: ["url"],
        requiresCredentials: false,
        secretName: "PHISHTANK_API_KEY",
        disableEnvFlag: "CYBERSHIELD_DISABLE_PHISHTANK",
        consentRequired: true,
        executionScope: "backend",
        timeoutMs: 5_000,
        cacheTtlSeconds: 900,
        rateLimitNote: "Strict community rate limits; setting optional PHISHTANK_API_KEY and descriptive User-Agent improves reliability.",
    },
    pwned_passwords: {
        id: "pwned_passwords",
        displayName: "Have I Been Pwned (Pwned Passwords v3)",
        supportedTypes: ["password_prefix"],
        requiresCredentials: false,
        secretName: null,
        disableEnvFlag: "CYBERSHIELD_DISABLE_PWNED_PASSWORDS",
        consentRequired: true,
        executionScope: "browser_k_anonymity",
        timeoutMs: 6_000,
        cacheTtlSeconds: 0,
        rateLimitNote: "Free k-anonymity range API with Add-Padding: true executed solely from browser memory.",
        attributionNote: "Pwned Passwords breach corpus by Have I Been Pwned (CC BY 4.0); only first 5 SHA-1 characters leave the browser.",
    },
    rdap: {
        id: "rdap",
        displayName: "IANA RDAP Domain Intelligence",
        supportedTypes: ["domain"],
        requiresCredentials: false,
        secretName: null,
        disableEnvFlag: "CYBERSHIELD_DISABLE_RDAP",
        consentRequired: true,
        executionScope: "backend",
        timeoutMs: 4_500,
        cacheTtlSeconds: 3600,
        rateLimitNote: "Public registry RDAP endpoints discovered via IANA bootstrap.",
    },
    google_doh: {
        id: "google_doh",
        displayName: "Google DNS-over-HTTPS",
        supportedTypes: ["domain"],
        requiresCredentials: false,
        secretName: null,
        disableEnvFlag: "CYBERSHIELD_DISABLE_GOOGLE_DOH",
        consentRequired: true,
        executionScope: "backend",
        timeoutMs: 3_500,
        cacheTtlSeconds: 300,
        rateLimitNote: "Supports A, AAAA, CNAME, MX, and TXT records with SSRF IP validation.",
    },
    abuseipdb: {
        id: "abuseipdb",
        displayName: "AbuseIPDB v2",
        supportedTypes: ["ip"],
        requiresCredentials: true,
        secretName: "ABUSEIPDB_API_KEY",
        disableEnvFlag: "CYBERSHIELD_DISABLE_ABUSEIPDB",
        consentRequired: true,
        executionScope: "backend",
        timeoutMs: 5_000,
        cacheTtlSeconds: 900,
        rateLimitNote: "Free tier: 1,000 checks/day; only public non-reserved IP addresses are eligible.",
    },
    alienvault_otx: {
        id: "alienvault_otx",
        displayName: "AlienVault OTX",
        supportedTypes: ["url", "domain", "ip", "file_hash"],
        requiresCredentials: true,
        secretName: "OTX_API_KEY",
        disableEnvFlag: "CYBERSHIELD_DISABLE_OTX",
        consentRequired: true,
        executionScope: "backend",
        timeoutMs: 5_000,
        cacheTtlSeconds: 900,
        rateLimitNote: "Community threat pulse intelligence API requiring X-OTX-API-KEY header.",
    },
    urlscan: {
        id: "urlscan",
        displayName: "urlscan.io (Search Lookup Only)",
        supportedTypes: ["domain"],
        requiresCredentials: true,
        secretName: "URLSCAN_API_KEY",
        disableEnvFlag: "CYBERSHIELD_DISABLE_URLSCAN",
        consentRequired: true,
        executionScope: "backend",
        timeoutMs: 5_000,
        cacheTtlSeconds: 900,
        rateLimitNote: "Configured strictly for historical search index queries; never submits private URLs to public scans.",
    },
    gemini: {
        id: "gemini",
        displayName: "Gemini (ShieldAI Explanation Layer)",
        supportedTypes: ["ai_explanation"],
        requiresCredentials: true,
        secretName: "GEMINI_API_KEY",
        disableEnvFlag: "CYBERSHIELD_DISABLE_GEMINI",
        consentRequired: true,
        executionScope: "backend",
        timeoutMs: 25_000,
        cacheTtlSeconds: 0,
        rateLimitNote: "Optional explanation layer using official @google/genai SDK; deterministic local engines never depend on Gemini.",
    },
};
function readProviderSecret(secretName) {
    if (!secretName)
        return undefined;
    const val = process.env[secretName]?.trim();
    if (!val || val.startsWith("your_") || val === "replace_me") {
        return undefined;
    }
    return val;
}
function isProviderEnabled(entry) {
    return process.env[entry.disableEnvFlag]?.trim().toLowerCase() !== "true";
}
function getProviderStatus(id) {
    const entry = exports.PROVIDER_REGISTRY[id];
    const enabled = isProviderEnabled(entry);
    const configured = !entry.requiresCredentials || Boolean(readProviderSecret(entry.secretName));
    let state = "available";
    let statusNote = entry.requiresCredentials
        ? "Credentials configured on server."
        : "No API credential required.";
    if (!enabled) {
        state = "disabled";
        statusNote = `Disabled via ${entry.disableEnvFlag}=true.`;
    }
    else if (!configured) {
        state = "not_configured";
        statusNote = `Awaiting server secret (${entry.secretName}).`;
    }
    else if (id === "pwned_passwords") {
        statusNote = "Active via browser-side SHA-1 k-anonymity range check with user consent.";
    }
    return {
        id: entry.id,
        displayName: entry.displayName,
        supportedTypes: entry.supportedTypes,
        requiresCredentials: entry.requiresCredentials,
        secretName: entry.secretName,
        configured,
        enabled,
        consentRequired: entry.consentRequired,
        executionScope: entry.executionScope,
        timeoutMs: entry.timeoutMs,
        cacheTtlSeconds: entry.cacheTtlSeconds,
        state,
        statusNote,
        attributionNote: entry.attributionNote,
    };
}
function getAllProviderStatuses() {
    return Object.keys(exports.PROVIDER_REGISTRY).map((id) => getProviderStatus(id));
}
//# sourceMappingURL=registry.js.map