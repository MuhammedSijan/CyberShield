"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeVtSignal = normalizeVtSignal;
exports.normalizeDomainIntelSignals = normalizeDomainIntelSignals;
exports.checkGoogleSafeBrowsing = checkGoogleSafeBrowsing;
exports.checkUrlhaus = checkUrlhaus;
exports.checkThreatFox = checkThreatFox;
exports.checkPhishTank = checkPhishTank;
exports.checkAbuseIpDb = checkAbuseIpDb;
exports.checkAlienVaultOtx = checkAlienVaultOtx;
exports.checkUrlscanHistory = checkUrlscanHistory;
exports.runUrlMultiProviderSuite = runUrlMultiProviderSuite;
exports.runFileHashMultiProviderSuite = runFileHashMultiProviderSuite;
const firebase_functions_1 = require("firebase-functions");
const vt_1 = require("../utils/vt");
const urlIntel_1 = require("../utils/urlIntel");
const registry_1 = require("./registry");
const cache_1 = require("./cache");
async function fetchJsonWithTimeout(url, init, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { ...init, signal: controller.signal, redirect: "error" });
        const text = await res.text();
        let data = null;
        try {
            data = text ? JSON.parse(text) : null;
        }
        catch {
            data = null;
        }
        return { status: res.status, ok: res.ok, data };
    }
    finally {
        clearTimeout(timer);
    }
}
function makeUnusableSignal(providerId, category, status, providerState, summary, limitations, observedValue) {
    const entry = registry_1.PROVIDER_REGISTRY[providerId];
    return {
        evidenceId: `sig-${providerId}-${category}`,
        providerId,
        providerName: entry.displayName,
        category,
        status,
        providerState,
        summary,
        observedValue,
        limitations,
        timestamp: new Date().toISOString(),
    };
}
function normalizeVtSignal(category, vtResult, observedValue) {
    const entry = registry_1.PROVIDER_REGISTRY.virustotal;
    let status = "unavailable";
    let providerState = "available";
    if (vtResult.status === "completed") {
        if (vtResult.maliciousCount > 0) {
            status = "known_malicious";
        }
        else if (vtResult.suspiciousCount > 0) {
            status = "suspicious";
        }
        else {
            status = "no_known_threat";
        }
    }
    else if (vtResult.status === "not-found") {
        status = "no_known_threat";
    }
    else if (vtResult.error?.includes("rate limit")) {
        status = "rate_limited";
        providerState = "rate_limited";
    }
    else if (vtResult.error?.includes("not configured")) {
        status = "not_configured";
        providerState = "not_configured";
    }
    else {
        status = "unavailable";
        providerState = "temporarily_unavailable";
    }
    return {
        evidenceId: `sig-virustotal-${category}`,
        providerId: "virustotal",
        providerName: entry.displayName,
        category,
        status,
        providerState,
        summary: vtResult.summary,
        observedValue,
        maliciousCount: vtResult.maliciousCount,
        suspiciousCount: vtResult.suspiciousCount,
        totalEngines: vtResult.totalEngines,
        limitations: [
            vtResult.status === "not-found"
                ? "No prior VirusTotal report existed; absence from cache never guarantees safety."
                : "Engine detections represent external vendor consensus at scan timestamp.",
        ],
        timestamp: new Date().toISOString(),
    };
}
function normalizeDomainIntelSignals(domainIntel, hostname) {
    const signals = [];
    if (domainIntel.ssrfBlocked) {
        const msg = domainIntel.note || "Blocked by SSRF safeguard.";
        signals.push(makeUnusableSignal("google_doh", "domain", "unsupported", "unsupported_input", msg, ["Private/loopback or invalid target blocked."], hostname), makeUnusableSignal("rdap", "domain", "unsupported", "unsupported_input", msg, ["Private/loopback or invalid target blocked."], hostname));
        return signals;
    }
    const dohReady = (0, registry_1.getProviderStatus)("google_doh");
    if (!dohReady.enabled) {
        signals.push(makeUnusableSignal("google_doh", "domain", "unavailable", "disabled", dohReady.statusNote, ["Disabled via server flag."], hostname));
    }
    else if (domainIntel.dnsResolved || (domainIntel.mxRecords && domainIntel.mxRecords.length > 0)) {
        const parts = [];
        if (domainIntel.resolvedIps?.length)
            parts.push(`A=${domainIntel.resolvedIps.join(", ")}`);
        if (domainIntel.ipv6Addresses?.length)
            parts.push(`AAAA=${domainIntel.ipv6Addresses[0]}`);
        if (domainIntel.cnameRecords?.length)
            parts.push(`CNAME=${domainIntel.cnameRecords[0]}`);
        if (domainIntel.mxRecords?.length)
            parts.push(`MX records=${domainIntel.mxRecords.length}`);
        if (domainIntel.txtRecords?.length)
            parts.push(`TXT records=${domainIntel.txtRecords.length}`);
        signals.push({
            evidenceId: "sig-google-doh",
            providerId: "google_doh",
            providerName: registry_1.PROVIDER_REGISTRY.google_doh.displayName,
            category: "domain",
            status: "no_known_threat",
            providerState: "available",
            summary: `DNS resolved (${parts.join("; ") || "record found"}).`,
            observedValue: hostname,
            limitations: ["DNS record presence alone neither confirms trust nor proves phishing."],
            details: {
                resolvedIps: domainIntel.resolvedIps,
                ipv6Addresses: domainIntel.ipv6Addresses,
                cnameRecords: domainIntel.cnameRecords,
                mxRecords: domainIntel.mxRecords,
                txtRecords: domainIntel.txtRecords,
            },
            timestamp: new Date().toISOString(),
        });
    }
    else {
        signals.push(makeUnusableSignal("google_doh", "domain", "unavailable", "temporarily_unavailable", "Domain did not return DNS records or lookup was unavailable.", ["Missing DNS records are inconclusive rather than proof of maliciousness."], hostname));
    }
    const rdapReady = (0, registry_1.getProviderStatus)("rdap");
    if (!rdapReady.enabled) {
        signals.push(makeUnusableSignal("rdap", "domain", "unavailable", "disabled", rdapReady.statusNote, ["Disabled via server flag."], hostname));
    }
    else if (domainIntel.registrationDate || domainIntel.registrar) {
        let isVeryRecent = false;
        if (domainIntel.registrationDate) {
            const createdMs = Date.parse(domainIntel.registrationDate);
            if (!Number.isNaN(createdMs) && Date.now() - createdMs < 30 * 24 * 60 * 60 * 1000) {
                isVeryRecent = true;
            }
        }
        signals.push({
            evidenceId: "sig-rdap",
            providerId: "rdap",
            providerName: registry_1.PROVIDER_REGISTRY.rdap.displayName,
            category: "domain",
            status: isVeryRecent ? "suspicious" : "no_known_threat",
            providerState: "available",
            summary: `${domainIntel.registrar ? `Registrar: ${domainIntel.registrar}. ` : ""}${domainIntel.registrationDate ? `Created: ${domainIntel.registrationDate}. ` : ""}${domainIntel.expirationDate ? `Expires: ${domainIntel.expirationDate}.` : ""}`.trim(),
            observedValue: hostname,
            limitations: [
                isVeryRecent
                    ? "Newly registered domain (<30 days) is contextual only and not conclusive proof of phishing."
                    : "Domain age alone does not prevent hijacked or compromised domains from hosting threats.",
            ],
            details: {
                registrar: domainIntel.registrar,
                registrationDate: domainIntel.registrationDate,
                expirationDate: domainIntel.expirationDate,
                rdapStatuses: domainIntel.rdapStatuses,
                nameservers: domainIntel.nameservers,
            },
            timestamp: new Date().toISOString(),
        });
    }
    else {
        signals.push(makeUnusableSignal("rdap", "domain", "unavailable", "temporarily_unavailable", "RDAP registration metadata was redacted, unavailable, or unsupported for this TLD.", ["Redacted RDAP data is common under privacy regulations and is not malicious evidence."], hostname));
    }
    return signals;
}
async function checkGoogleSafeBrowsing(sanitizedUrl) {
    const statusInfo = (0, registry_1.getProviderStatus)("google_safe_browsing");
    if (!statusInfo.enabled || !statusInfo.configured) {
        return makeUnusableSignal("google_safe_browsing", "url", statusInfo.enabled ? "not_configured" : "unavailable", statusInfo.state, statusInfo.statusNote, ["Google Safe Browsing API key is not configured."], sanitizedUrl);
    }
    const cacheKey = `gsb:${sanitizedUrl}`;
    const cached = (0, cache_1.getCachedProviderValue)(cacheKey);
    if (cached)
        return cached;
    const apiKey = (0, registry_1.readProviderSecret)("GOOGLE_SAFE_BROWSING_API_KEY");
    try {
        const res = await fetchJsonWithTimeout(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                client: { clientId: "cybershield-security", clientVersion: "2.2.0" },
                threatInfo: {
                    threatTypes: [
                        "MALWARE",
                        "SOCIAL_ENGINEERING",
                        "UNWANTED_SOFTWARE",
                        "POTENTIALLY_HARMFUL_APPLICATION",
                    ],
                    platformTypes: ["ANY_PLATFORM"],
                    threatEntryTypes: ["URL"],
                    threatEntries: [{ url: sanitizedUrl }],
                },
            }),
        }, registry_1.PROVIDER_REGISTRY.google_safe_browsing.timeoutMs);
        if (res.status === 429) {
            return makeUnusableSignal("google_safe_browsing", "url", "rate_limited", "rate_limited", "Google Safe Browsing quota limit reached.", ["Daily or per-minute Safe Browsing quota exceeded."], sanitizedUrl);
        }
        if (!res.ok) {
            return makeUnusableSignal("google_safe_browsing", "url", "unavailable", "temporarily_unavailable", `Google Safe Browsing returned HTTP ${res.status}.`, ["Provider error or invalid credential scope."], sanitizedUrl);
        }
        const payload = res.data;
        const matches = Array.isArray(payload?.matches) ? payload.matches : [];
        const signal = matches.length > 0
            ? {
                evidenceId: "sig-google-safe-browsing",
                providerId: "google_safe_browsing",
                providerName: registry_1.PROVIDER_REGISTRY.google_safe_browsing.displayName,
                category: "url",
                status: "known_malicious",
                providerState: "available",
                summary: `Matched Google Safe Browsing threat list(s): ${matches.map((m) => m.threatType || "THREAT").join(", ")}.`,
                observedValue: sanitizedUrl,
                maliciousCount: matches.length,
                limitations: ["Intended for non-commercial lookups; Google Web Risk covers commercial SLAs."],
                recommendedAction: "Do not visit this URL or enter credentials; block or discard it.",
                details: { matches },
                timestamp: new Date().toISOString(),
            }
            : {
                evidenceId: "sig-google-safe-browsing",
                providerId: "google_safe_browsing",
                providerName: registry_1.PROVIDER_REGISTRY.google_safe_browsing.displayName,
                category: "url",
                status: "no_known_threat",
                providerState: "available",
                summary: "No matching threat list entry on Google Safe Browsing.",
                observedValue: sanitizedUrl,
                limitations: ["Absence from Safe Browsing lists never guarantees a URL is safe."],
                timestamp: new Date().toISOString(),
            };
        (0, cache_1.setCachedProviderValue)(cacheKey, signal, registry_1.PROVIDER_REGISTRY.google_safe_browsing.cacheTtlSeconds);
        return signal;
    }
    catch (err) {
        firebase_functions_1.logger.warn("Safe Browsing lookup failed:", err);
        return makeUnusableSignal("google_safe_browsing", "url", "unavailable", "temporarily_unavailable", "Google Safe Browsing lookup timed out or failed.", ["Network timeout or service unreachable."], sanitizedUrl);
    }
}
async function checkUrlhaus(target, lookupType) {
    const statusInfo = (0, registry_1.getProviderStatus)("urlhaus");
    if (!statusInfo.enabled || !statusInfo.configured) {
        return makeUnusableSignal("urlhaus", lookupType, statusInfo.enabled ? "not_configured" : "unavailable", statusInfo.state, statusInfo.statusNote, ["Requires free abuse.ch Auth-Key (URLHAUS_AUTH_KEY). Covers malware distribution, not all phishing."], target);
    }
    const cacheKey = `urlhaus:${lookupType}:${target}`;
    const cached = (0, cache_1.getCachedProviderValue)(cacheKey);
    if (cached)
        return cached;
    const authKey = (0, registry_1.readProviderSecret)("URLHAUS_AUTH_KEY");
    const endpoint = lookupType === "url"
        ? "https://urlhaus-api.abuse.ch/v1/url/"
        : "https://urlhaus-api.abuse.ch/v1/payload/";
    const body = lookupType === "url"
        ? new URLSearchParams({ url: target }).toString()
        : new URLSearchParams({ sha256_hash: target }).toString();
    try {
        const res = await fetchJsonWithTimeout(endpoint, {
            method: "POST",
            headers: {
                "Auth-Key": authKey,
                "Content-Type": "application/x-www-form-urlencoded",
            },
            body,
        }, registry_1.PROVIDER_REGISTRY.urlhaus.timeoutMs);
        if (res.status === 429) {
            return makeUnusableSignal("urlhaus", lookupType, "rate_limited", "rate_limited", "URLhaus rate limit exceeded.", ["Retry shortly."], target);
        }
        if (!res.ok) {
            return makeUnusableSignal("urlhaus", lookupType, "unavailable", "temporarily_unavailable", `URLhaus returned HTTP ${res.status}.`, ["Check URLHAUS_AUTH_KEY validity."], target);
        }
        const data = res.data;
        const found = data?.query_status === "ok";
        const signal = found
            ? {
                evidenceId: `sig-urlhaus-${lookupType}`,
                providerId: "urlhaus",
                providerName: registry_1.PROVIDER_REGISTRY.urlhaus.displayName,
                category: lookupType,
                status: "known_malicious",
                providerState: "available",
                summary: `URLhaus malware record matched (${data?.threat || data?.signature || "malware_download"}${data?.url_status ? `, status: ${data.url_status}` : ""}).`,
                observedValue: target,
                maliciousCount: 1,
                limitations: ["abuse.ch URLhaus specializes in malware distribution URLs/payloads."],
                recommendedAction: "Do not download or execute payloads from this source.",
                details: { threat: data?.threat, signature: data?.signature, tags: data?.tags },
                timestamp: new Date().toISOString(),
            }
            : {
                evidenceId: `sig-urlhaus-${lookupType}`,
                providerId: "urlhaus",
                providerName: registry_1.PROVIDER_REGISTRY.urlhaus.displayName,
                category: lookupType,
                status: "no_known_threat",
                providerState: "available",
                summary: "No matching malware distribution record found in URLhaus.",
                observedValue: target,
                limitations: ["URLhaus tracks malware delivery; absence does not cover credential phishing."],
                timestamp: new Date().toISOString(),
            };
        (0, cache_1.setCachedProviderValue)(cacheKey, signal, registry_1.PROVIDER_REGISTRY.urlhaus.cacheTtlSeconds);
        return signal;
    }
    catch (err) {
        firebase_functions_1.logger.warn("URLhaus lookup error:", err);
        return makeUnusableSignal("urlhaus", lookupType, "unavailable", "temporarily_unavailable", "URLhaus lookup timed out or failed.", ["Network unreachable."], target);
    }
}
async function checkThreatFox(indicator, lookupType) {
    const statusInfo = (0, registry_1.getProviderStatus)("threatfox");
    if (!statusInfo.enabled || !statusInfo.configured) {
        return makeUnusableSignal("threatfox", lookupType, statusInfo.enabled ? "not_configured" : "unavailable", statusInfo.state, statusInfo.statusNote, ["Requires free abuse.ch Auth-Key (THREATFOX_AUTH_KEY)."], indicator);
    }
    const cacheKey = `threatfox:${lookupType}:${indicator}`;
    const cached = (0, cache_1.getCachedProviderValue)(cacheKey);
    if (cached)
        return cached;
    const authKey = (0, registry_1.readProviderSecret)("THREATFOX_AUTH_KEY");
    const bodyPayload = lookupType === "file_hash"
        ? { query: "search_hash", hash: indicator }
        : { query: "search_ioc", search_term: indicator };
    try {
        const res = await fetchJsonWithTimeout("https://threatfox-api.abuse.ch/api/v1/", {
            method: "POST",
            headers: {
                "Auth-Key": authKey,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(bodyPayload),
        }, registry_1.PROVIDER_REGISTRY.threatfox.timeoutMs);
        if (res.status === 429) {
            return makeUnusableSignal("threatfox", lookupType, "rate_limited", "rate_limited", "ThreatFox rate limit reached.", ["Retry later."], indicator);
        }
        if (!res.ok) {
            return makeUnusableSignal("threatfox", lookupType, "unavailable", "temporarily_unavailable", `ThreatFox returned HTTP ${res.status}.`, ["Verify THREATFOX_AUTH_KEY."], indicator);
        }
        const data = res.data;
        const hits = data?.query_status === "ok" && Array.isArray(data.data) ? data.data : [];
        const signal = hits.length > 0
            ? {
                evidenceId: `sig-threatfox-${lookupType}`,
                providerId: "threatfox",
                providerName: registry_1.PROVIDER_REGISTRY.threatfox.displayName,
                category: lookupType,
                status: "known_malicious",
                providerState: "available",
                summary: `ThreatFox matched ${hits.length} IOC report(s): ${hits[0]?.malware_printable || hits[0]?.threat_type || "Malware IOC"} (confidence ${hits[0]?.confidence_level ?? "N/A"}%).`,
                observedValue: indicator,
                maliciousCount: hits.length,
                limitations: ["ThreatFox intelligence covers community-reported malware IOCs and should correlate with local checks."],
                details: { hits: hits.slice(0, 3) },
                timestamp: new Date().toISOString(),
            }
            : {
                evidenceId: `sig-threatfox-${lookupType}`,
                providerId: "threatfox",
                providerName: registry_1.PROVIDER_REGISTRY.threatfox.displayName,
                category: lookupType,
                status: "no_known_threat",
                providerState: "available",
                summary: "No matching IOC found in ThreatFox.",
                observedValue: indicator,
                limitations: ["Absence from ThreatFox does not prove legitimacy."],
                timestamp: new Date().toISOString(),
            };
        (0, cache_1.setCachedProviderValue)(cacheKey, signal, registry_1.PROVIDER_REGISTRY.threatfox.cacheTtlSeconds);
        return signal;
    }
    catch (err) {
        firebase_functions_1.logger.warn("ThreatFox lookup error:", err);
        return makeUnusableSignal("threatfox", lookupType, "unavailable", "temporarily_unavailable", "ThreatFox lookup timed out or failed.", ["Network error."], indicator);
    }
}
async function checkPhishTank(sanitizedUrl) {
    const statusInfo = (0, registry_1.getProviderStatus)("phishtank");
    if (!statusInfo.enabled) {
        return makeUnusableSignal("phishtank", "url", "unavailable", "disabled", statusInfo.statusNote, ["Disabled on server."], sanitizedUrl);
    }
    const cacheKey = `phishtank:${sanitizedUrl}`;
    const cached = (0, cache_1.getCachedProviderValue)(cacheKey);
    if (cached)
        return cached;
    const form = new URLSearchParams({ url: sanitizedUrl, format: "json" });
    const appKey = (0, registry_1.readProviderSecret)("PHISHTANK_API_KEY");
    if (appKey) {
        form.set("app_key", appKey);
    }
    try {
        const res = await fetchJsonWithTimeout("https://checkurl.phishtank.com/checkurl/", {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                "User-Agent": "phishtank/cybershield-security",
            },
            body: form.toString(),
        }, registry_1.PROVIDER_REGISTRY.phishtank.timeoutMs);
        if (res.status === 429 || res.status === 509) {
            return makeUnusableSignal("phishtank", "url", "rate_limited", "rate_limited", "PhishTank rate limit reached (configure PHISHTANK_API_KEY for higher quota).", ["Community rate limit hit."], sanitizedUrl);
        }
        if (!res.ok || !res.data || typeof res.data !== "object") {
            return makeUnusableSignal("phishtank", "url", "unavailable", "temporarily_unavailable", `PhishTank response unavailable (HTTP ${res.status}).`, ["PhishTank blocks unkeyed bursts or returned non-JSON."], sanitizedUrl);
        }
        const payload = res.data;
        const r = payload.results;
        let signal;
        if (r?.in_database && r?.valid) {
            signal = {
                evidenceId: "sig-phishtank-url",
                providerId: "phishtank",
                providerName: registry_1.PROVIDER_REGISTRY.phishtank.displayName,
                category: "url",
                status: "known_malicious",
                providerState: "available",
                summary: `Verified active phishing URL in PhishTank${r.verified ? " (community verified)" : ""}.`,
                observedValue: sanitizedUrl,
                maliciousCount: 1,
                limitations: ["PhishTank covers community-submitted phishing targets."],
                recommendedAction: "Treat as confirmed phishing and do not open or submit credentials.",
                timestamp: new Date().toISOString(),
            };
        }
        else if (r?.in_database && r?.valid === false) {
            signal = {
                evidenceId: "sig-phishtank-url",
                providerId: "phishtank",
                providerName: registry_1.PROVIDER_REGISTRY.phishtank.displayName,
                category: "url",
                status: "suspicious",
                providerState: "available",
                summary: "URL previously appeared in PhishTank records but is currently marked invalid/inactive.",
                observedValue: sanitizedUrl,
                limitations: ["Historical PhishTank presence warrants caution."],
                timestamp: new Date().toISOString(),
            };
        }
        else {
            signal = {
                evidenceId: "sig-phishtank-url",
                providerId: "phishtank",
                providerName: registry_1.PROVIDER_REGISTRY.phishtank.displayName,
                category: "url",
                status: "no_known_threat",
                providerState: "available",
                summary: "Not currently listed in PhishTank database.",
                observedValue: sanitizedUrl,
                limitations: ["Absence from PhishTank never proves a site is legitimate."],
                timestamp: new Date().toISOString(),
            };
        }
        (0, cache_1.setCachedProviderValue)(cacheKey, signal, registry_1.PROVIDER_REGISTRY.phishtank.cacheTtlSeconds);
        return signal;
    }
    catch (err) {
        firebase_functions_1.logger.warn("PhishTank lookup error:", err);
        return makeUnusableSignal("phishtank", "url", "unavailable", "temporarily_unavailable", "PhishTank lookup timed out or was blocked.", ["Network or rate-limit block."], sanitizedUrl);
    }
}
async function checkAbuseIpDb(ipAddress) {
    if ((0, urlIntel_1.isPrivateOrReservedIp)(ipAddress)) {
        return makeUnusableSignal("abuseipdb", "ip", "unsupported", "unsupported_input", "Private/loopback IP addresses cannot be sent to AbuseIPDB.", ["SSRF/privacy protection blocked internal IP transmission."], ipAddress);
    }
    const statusInfo = (0, registry_1.getProviderStatus)("abuseipdb");
    if (!statusInfo.enabled || !statusInfo.configured) {
        return makeUnusableSignal("abuseipdb", "ip", statusInfo.enabled ? "not_configured" : "unavailable", statusInfo.state, statusInfo.statusNote, ["ABUSEIPDB_API_KEY not configured."], ipAddress);
    }
    const cacheKey = `abuseipdb:${ipAddress}`;
    const cached = (0, cache_1.getCachedProviderValue)(cacheKey);
    if (cached)
        return cached;
    const key = (0, registry_1.readProviderSecret)("ABUSEIPDB_API_KEY");
    try {
        const res = await fetchJsonWithTimeout(`https://api.abuseipdb.com/api/v2/check?ipAddress=${encodeURIComponent(ipAddress)}&maxAgeInDays=90`, {
            method: "GET",
            headers: { Key: key, Accept: "application/json" },
        }, registry_1.PROVIDER_REGISTRY.abuseipdb.timeoutMs);
        if (res.status === 429) {
            return makeUnusableSignal("abuseipdb", "ip", "rate_limited", "rate_limited", "AbuseIPDB daily quota limit reached.", ["Quota exhausted."], ipAddress);
        }
        if (!res.ok) {
            return makeUnusableSignal("abuseipdb", "ip", "unavailable", "temporarily_unavailable", `AbuseIPDB returned HTTP ${res.status}.`, ["Check ABUSEIPDB_API_KEY."], ipAddress);
        }
        const payload = res.data?.data;
        const score = Number(payload?.abuseConfidenceScore ?? 0);
        const reports = Number(payload?.totalReports ?? 0);
        const signal = {
            evidenceId: "sig-abuseipdb-ip",
            providerId: "abuseipdb",
            providerName: registry_1.PROVIDER_REGISTRY.abuseipdb.displayName,
            category: "ip",
            status: score >= 75 ? "known_malicious" : score >= 25 ? "suspicious" : "no_known_threat",
            providerState: "available",
            summary: reports > 0
                ? `AbuseIPDB confidence ${score}% across ${reports} report(s)${payload?.isp ? ` (${payload.isp})` : ""}.`
                : `No recent abuse reports for IP ${ipAddress} in the past 90 days.`,
            observedValue: ipAddress,
            maliciousCount: score >= 75 ? 1 : 0,
            suspiciousCount: score >= 25 && score < 75 ? 1 : 0,
            limitations: ["Shared CDN or cloud hosting IPs can carry historical reports unrelated to a specific site."],
            details: { abuseConfidenceScore: score, totalReports: reports, isp: payload?.isp, usageType: payload?.usageType },
            timestamp: new Date().toISOString(),
        };
        (0, cache_1.setCachedProviderValue)(cacheKey, signal, registry_1.PROVIDER_REGISTRY.abuseipdb.cacheTtlSeconds);
        return signal;
    }
    catch (err) {
        firebase_functions_1.logger.warn("AbuseIPDB lookup error:", err);
        return makeUnusableSignal("abuseipdb", "ip", "unavailable", "temporarily_unavailable", "AbuseIPDB lookup timed out.", ["Network failure."], ipAddress);
    }
}
async function checkAlienVaultOtx(indicator, lookupType) {
    if (lookupType === "ip" && (0, urlIntel_1.isPrivateOrReservedIp)(indicator)) {
        return makeUnusableSignal("alienvault_otx", "ip", "unsupported", "unsupported_input", "Private IP excluded from OTX.", ["Private IP protection."], indicator);
    }
    const statusInfo = (0, registry_1.getProviderStatus)("alienvault_otx");
    if (!statusInfo.enabled || !statusInfo.configured) {
        return makeUnusableSignal("alienvault_otx", lookupType, statusInfo.enabled ? "not_configured" : "unavailable", statusInfo.state, statusInfo.statusNote, ["OTX_API_KEY not configured."], indicator);
    }
    const cacheKey = `otx:${lookupType}:${indicator}`;
    const cached = (0, cache_1.getCachedProviderValue)(cacheKey);
    if (cached)
        return cached;
    const key = (0, registry_1.readProviderSecret)("OTX_API_KEY");
    const path = lookupType === "domain"
        ? `https://otx.alienvault.com/api/v1/indicators/domain/${encodeURIComponent(indicator)}/general`
        : lookupType === "ip"
            ? `https://otx.alienvault.com/api/v1/indicators/IPv4/${encodeURIComponent(indicator)}/general`
            : `https://otx.alienvault.com/api/v1/indicator/file/${encodeURIComponent(indicator)}/general`;
    try {
        const res = await fetchJsonWithTimeout(path, { method: "GET", headers: { "X-OTX-API-KEY": key } }, registry_1.PROVIDER_REGISTRY.alienvault_otx.timeoutMs);
        if (res.status === 429) {
            return makeUnusableSignal("alienvault_otx", lookupType, "rate_limited", "rate_limited", "AlienVault OTX rate limit reached.", ["Quota reached."], indicator);
        }
        if (!res.ok) {
            return makeUnusableSignal("alienvault_otx", lookupType, "unavailable", "temporarily_unavailable", `AlienVault OTX returned HTTP ${res.status}.`, ["Check OTX_API_KEY."], indicator);
        }
        const pulseCount = Number(res.data?.pulse_info?.count ?? 0);
        const signal = {
            evidenceId: `sig-otx-${lookupType}`,
            providerId: "alienvault_otx",
            providerName: registry_1.PROVIDER_REGISTRY.alienvault_otx.displayName,
            category: lookupType,
            status: pulseCount >= 3 ? "suspicious" : pulseCount >= 1 ? "suspicious" : "no_known_threat",
            providerState: "available",
            summary: pulseCount > 0
                ? `Referenced in ${pulseCount} AlienVault OTX community threat pulse(s).`
                : "No AlienVault OTX pulses associated with this indicator.",
            observedValue: indicator,
            suspiciousCount: pulseCount > 0 ? pulseCount : 0,
            limitations: ["Community OTX pulses vary in curation quality and age."],
            timestamp: new Date().toISOString(),
        };
        (0, cache_1.setCachedProviderValue)(cacheKey, signal, registry_1.PROVIDER_REGISTRY.alienvault_otx.cacheTtlSeconds);
        return signal;
    }
    catch (err) {
        firebase_functions_1.logger.warn("OTX lookup error:", err);
        return makeUnusableSignal("alienvault_otx", lookupType, "unavailable", "temporarily_unavailable", "AlienVault OTX lookup timed out.", ["Network failure."], indicator);
    }
}
async function checkUrlscanHistory(domain) {
    const statusInfo = (0, registry_1.getProviderStatus)("urlscan");
    if (!statusInfo.enabled || !statusInfo.configured) {
        return makeUnusableSignal("urlscan", "domain", statusInfo.enabled ? "not_configured" : "unavailable", statusInfo.state, statusInfo.statusNote, ["URLSCAN_API_KEY not configured (search-only lookup)."], domain);
    }
    const cacheKey = `urlscan:${domain}`;
    const cached = (0, cache_1.getCachedProviderValue)(cacheKey);
    if (cached)
        return cached;
    const key = (0, registry_1.readProviderSecret)("URLSCAN_API_KEY");
    try {
        const res = await fetchJsonWithTimeout(`https://urlscan.io/api/v1/search/?q=${encodeURIComponent(`page.domain:${domain}`)}&size=5`, { method: "GET", headers: { "API-Key": key } }, registry_1.PROVIDER_REGISTRY.urlscan.timeoutMs);
        if (res.status === 429) {
            return makeUnusableSignal("urlscan", "domain", "rate_limited", "rate_limited", "urlscan.io search quota reached.", ["Quota reached."], domain);
        }
        if (!res.ok) {
            return makeUnusableSignal("urlscan", "domain", "unavailable", "temporarily_unavailable", `urlscan.io returned HTTP ${res.status}.`, ["Verify URLSCAN_API_KEY."], domain);
        }
        const results = Array.isArray(res.data?.results)
            ? (res.data.results)
            : [];
        const flagged = results.filter((r) => Boolean(r.verdicts?.overall?.malicious));
        const signal = {
            evidenceId: "sig-urlscan-domain",
            providerId: "urlscan",
            providerName: registry_1.PROVIDER_REGISTRY.urlscan.displayName,
            category: "domain",
            status: flagged.length > 0 ? "known_malicious" : "no_known_threat",
            providerState: "available",
            summary: flagged.length > 0
                ? `urlscan.io historical archive flagged ${flagged.length} of ${results.length} scan(s) on ${domain} as malicious.`
                : `Checked ${results.length} historical urlscan.io record(s); none flagged malicious (read-only archive search).`,
            observedValue: domain,
            maliciousCount: flagged.length,
            limitations: ["Read-only search never submits URLs to public urlscan queues."],
            timestamp: new Date().toISOString(),
        };
        (0, cache_1.setCachedProviderValue)(cacheKey, signal, registry_1.PROVIDER_REGISTRY.urlscan.cacheTtlSeconds);
        return signal;
    }
    catch (err) {
        firebase_functions_1.logger.warn("urlscan lookup error:", err);
        return makeUnusableSignal("urlscan", "domain", "unavailable", "temporarily_unavailable", "urlscan.io search lookup timed out.", ["Network failure."], domain);
    }
}
async function runUrlMultiProviderSuite(sanitizedUrl, domainIntel, options = {}) {
    let hostname = "";
    let isIp = false;
    try {
        const parsed = new URL(sanitizedUrl);
        hostname = parsed.hostname.toLowerCase();
        isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(":");
    }
    catch {
        hostname = "";
    }
    const domainSignals = normalizeDomainIntelSignals(domainIntel, hostname);
    if (domainIntel.ssrfBlocked) {
        const blockedVt = {
            success: false,
            status: "unavailable",
            summary: domainIntel.note,
            maliciousCount: 0,
            suspiciousCount: 0,
            harmlessCount: 0,
            undetectedCount: 0,
            totalEngines: 0,
        };
        return {
            vtResult: blockedVt,
            signals: [normalizeVtSignal("url", blockedVt, sanitizedUrl), ...domainSignals],
        };
    }
    const ipCandidate = isIp ? hostname : domainIntel.resolvedIps?.[0];
    const [vtResult, gsbSignal, urlhausSignal, threatfoxSignal, phishTankSignal, abuseSignal, otxSignal, urlscanSignal] = await Promise.all([
        (0, vt_1.checkUrlSecurityVT)(sanitizedUrl, { allowSubmitIfNotFound: Boolean(options.submitIfNotFound) }),
        checkGoogleSafeBrowsing(sanitizedUrl),
        checkUrlhaus(sanitizedUrl, "url"),
        checkThreatFox(sanitizedUrl, "url"),
        checkPhishTank(sanitizedUrl),
        ipCandidate ? checkAbuseIpDb(ipCandidate) : Promise.resolve(null),
        hostname ? checkAlienVaultOtx(hostname, isIp ? "ip" : "domain") : Promise.resolve(null),
        hostname && !isIp ? checkUrlscanHistory(hostname) : Promise.resolve(null),
    ]);
    const signals = [
        normalizeVtSignal("url", vtResult, sanitizedUrl),
        ...domainSignals,
        gsbSignal,
        urlhausSignal,
        threatfoxSignal,
        phishTankSignal,
    ];
    if (abuseSignal)
        signals.push(abuseSignal);
    if (otxSignal)
        signals.push(otxSignal);
    if (urlscanSignal)
        signals.push(urlscanSignal);
    return { vtResult, signals };
}
async function runFileHashMultiProviderSuite(sha256Hash) {
    const [vtResult, urlhausSignal, threatfoxSignal, otxSignal] = await Promise.all([
        (0, vt_1.checkFileHashVT)(sha256Hash),
        checkUrlhaus(sha256Hash, "file_hash"),
        checkThreatFox(sha256Hash, "file_hash"),
        checkAlienVaultOtx(sha256Hash, "file_hash"),
    ]);
    return {
        vtResult,
        signals: [
            normalizeVtSignal("file_hash", vtResult, sha256Hash),
            urlhausSignal,
            threatfoxSignal,
            otxSignal,
        ],
    };
}
//# sourceMappingURL=adapters.js.map