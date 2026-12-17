"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.sanitizeUrlForExternal = sanitizeUrlForExternal;
exports.isPrivateOrReservedIp = isPrivateOrReservedIp;
exports.lookupDomainIntelligence = lookupDomainIntelligence;
const logger = __importStar(require("firebase-functions/logger"));
const SENSITIVE_QUERY_KEYS = new Set([
    "password",
    "passwd",
    "pwd",
    "secret",
    "token",
    "access_token",
    "id_token",
    "refresh_token",
    "api_key",
    "apikey",
    "auth",
    "session",
    "sessionid",
    "sid",
    "otp",
    "pin",
    "sig",
    "signature",
    "code",
    "state",
    "nonce",
    "key",
    "credential",
    "expires",
    "x-amz-signature",
    "x-amz-credential",
    "x-amz-security-token",
    "sv",
    "se",
    "sr",
    "sp",
]);
const SENSITIVE_PATH_PREFIX_RE = /(\/(?:reset[-_]?password|verify[-_]?(?:email|token|account)?|auth\/callback|magic[-_]?link|d|file\/d|share|invite)\/)([^/?#]{6,})/gi;
function sanitizeUrlForExternal(rawUrl) {
    try {
        const parsed = new URL(rawUrl);
        parsed.username = "";
        parsed.password = "";
        parsed.hash = "";
        for (const [key, val] of Array.from(parsed.searchParams.entries())) {
            if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
                parsed.searchParams.set(key, "REDACTED");
            }
            else if (val.length >= 24 && /^[A-Za-z0-9._~+/=-]{24,}$/.test(val)) {
                parsed.searchParams.set(key, "REDACTED_TOKEN");
            }
        }
        parsed.pathname = parsed.pathname
            .replace(SENSITIVE_PATH_PREFIX_RE, (_full, prefix) => `${prefix}REDACTED_ID`)
            .replace(/\/[A-Za-z0-9_-]{32,}(?=\/|$)/g, "/REDACTED_TOKEN");
        return parsed.toString();
    }
    catch {
        return rawUrl.slice(0, 256);
    }
}
function isPrivateOrReservedIp(ip) {
    const clean = ip.replace(/^\[|\]$/g, "").trim().toLowerCase();
    if (!clean)
        return true;
    if (clean === "127.0.0.1" ||
        clean === "0.0.0.0" ||
        clean === "::1" ||
        clean === "::" ||
        clean === "localhost") {
        return true;
    }
    // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
    const v4 = clean.startsWith("::ffff:") ? clean.slice(7) : clean;
    if (/^10\./.test(v4) ||
        /^127\./.test(v4) ||
        /^0\./.test(v4) ||
        /^169\.254\./.test(v4) ||
        /^192\.168\./.test(v4) ||
        /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(v4) ||
        /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(v4)) {
        return true;
    }
    if (clean.startsWith("fc") || clean.startsWith("fd") || clean.startsWith("fe80:")) {
        return true;
    }
    return false;
}
function isDisallowedHostname(hostname) {
    const lower = hostname.trim().toLowerCase();
    if (!lower)
        return true;
    if (lower === "localhost" ||
        lower.endsWith(".localhost") ||
        lower.endsWith(".local") ||
        lower.endsWith(".internal") ||
        lower.endsWith(".localdomain")) {
        return true;
    }
    return isPrivateOrReservedIp(lower);
}
function extractApexCandidate(hostname) {
    const parts = hostname.toLowerCase().split(".").filter(Boolean);
    if (parts.length <= 2)
        return hostname.toLowerCase();
    const lastTwo = parts.slice(-2).join(".");
    if (parts.length >= 3 &&
        /^(co|com|org|net|gov|edu|ac)\.[a-z]{2}$/.test(lastTwo)) {
        return parts.slice(-3).join(".");
    }
    return lastTwo;
}
async function fetchJsonWithTimeout(url, timeoutMs = 3500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, {
            method: "GET",
            headers: { Accept: "application/json" },
            redirect: "error",
            signal: controller.signal,
        });
        if (!res.ok)
            return null;
        return await res.json();
    }
    finally {
        clearTimeout(timer);
    }
}
const RDAP_BOOTSTRAP_URL = "https://data.iana.org/rdap/dns.json";
let cachedBootstrapServices = null;
let bootstrapExpiresAt = 0;
async function resolveRdapServerForDomain(apex) {
    const tld = apex.split(".").pop()?.toLowerCase() || "";
    if (!tld)
        return "https://rdap.org";
    if (!cachedBootstrapServices || Date.now() > bootstrapExpiresAt) {
        try {
            const data = (await fetchJsonWithTimeout(RDAP_BOOTSTRAP_URL, 3000));
            if (Array.isArray(data?.services)) {
                cachedBootstrapServices = data.services;
                bootstrapExpiresAt = Date.now() + 3600 * 1000;
            }
        }
        catch {
            // Fallback safely to rdap.org aggregator
        }
    }
    if (cachedBootstrapServices) {
        for (const [tlds, urls] of cachedBootstrapServices) {
            if (tlds.some((t) => t.toLowerCase() === tld) && urls.length > 0) {
                const httpsUrl = urls.find((u) => u.startsWith("https://")) || urls[0];
                return httpsUrl.replace(/\/+$/, "");
            }
        }
    }
    return "https://rdap.org";
}
async function queryDohRecord(hostname, type) {
    try {
        const res = (await fetchJsonWithTimeout(`https://dns.google/resolve?name=${encodeURIComponent(hostname)}&type=${encodeURIComponent(type)}`, 3000));
        if (!res || res.Status !== 0 || !Array.isArray(res.Answer))
            return [];
        const expectedTypeCode = {
            A: 1,
            CNAME: 5,
            MX: 15,
            TXT: 16,
            AAAA: 28,
        };
        const code = expectedTypeCode[type];
        return res.Answer.filter((a) => (!code || a.type === code) && typeof a.data === "string")
            .map((a) => String(a.data).replace(/^"|"$/g, "").trim())
            .filter(Boolean);
    }
    catch {
        return [];
    }
}
async function lookupDomainIntelligence(rawUrl) {
    const sanitizedUrl = sanitizeUrlForExternal(rawUrl);
    let parsed;
    try {
        parsed = new URL(rawUrl);
    }
    catch {
        return {
            status: "blocked_ssrf",
            sanitizedUrl,
            ssrfBlocked: true,
            ssrfReason: "Invalid URL format",
            note: "Target URL could not be parsed for external DNS/RDAP telemetry.",
        };
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return {
            status: "blocked_ssrf",
            sanitizedUrl,
            ssrfBlocked: true,
            ssrfReason: `Non-web scheme (${parsed.protocol})`,
            note: "Only HTTP/HTTPS targets qualify for external DNS and RDAP metadata lookups.",
        };
    }
    const hostname = parsed.hostname.toLowerCase();
    if (isDisallowedHostname(hostname)) {
        return {
            status: "blocked_ssrf",
            sanitizedUrl,
            ssrfBlocked: true,
            ssrfReason: "Private, loopback, or reserved internal hostname blocked",
            note: "Blocked external DNS/RDAP lookup for private or loopback address (SSRF safeguard).",
        };
    }
    const isRawIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(":");
    let dnsResolved = isRawIp;
    const resolvedIps = isRawIp ? [hostname] : [];
    let ipv6Addresses = [];
    let cnameRecords = [];
    let mxRecords = [];
    let txtRecords = [];
    if (!isRawIp) {
        const apex = extractApexCandidate(hostname);
        const [aRecords, aaaaRecords, cnameList, mxList, txtList] = await Promise.all([
            queryDohRecord(hostname, "A"),
            queryDohRecord(hostname, "AAAA"),
            queryDohRecord(hostname, "CNAME"),
            queryDohRecord(apex, "MX"),
            queryDohRecord(apex, "TXT"),
        ]);
        for (const ip of aRecords) {
            if (isPrivateOrReservedIp(ip)) {
                return {
                    status: "blocked_ssrf",
                    sanitizedUrl,
                    dnsResolved: true,
                    resolvedIps: aRecords.slice(0, 3),
                    ssrfBlocked: true,
                    ssrfReason: "DNS A-record resolved to private/reserved IP space (DNS rebinding safeguard)",
                    note: "DNS resolution returned a private/reserved IP address; further inspection halted.",
                };
            }
            resolvedIps.push(ip);
        }
        for (const ip6 of aaaaRecords) {
            if (isPrivateOrReservedIp(ip6)) {
                return {
                    status: "blocked_ssrf",
                    sanitizedUrl,
                    dnsResolved: true,
                    ipv6Addresses: aaaaRecords.slice(0, 3),
                    ssrfBlocked: true,
                    ssrfReason: "DNS AAAA-record resolved to loopback/private IPv6 space (DNS rebinding safeguard)",
                    note: "DNS resolution returned a reserved IPv6 address; further inspection halted.",
                };
            }
        }
        ipv6Addresses = aaaaRecords.slice(0, 4);
        cnameRecords = cnameList.slice(0, 4);
        mxRecords = mxList.slice(0, 5);
        txtRecords = txtList.slice(0, 5);
        dnsResolved = resolvedIps.length > 0 || ipv6Addresses.length > 0 || cnameRecords.length > 0;
    }
    let registrar;
    let registrationDate;
    let expirationDate;
    let rdapStatuses = [];
    let nameservers = [];
    if (!isRawIp) {
        try {
            const apex = extractApexCandidate(hostname);
            const rdapBase = await resolveRdapServerForDomain(apex);
            const rdapData = (await fetchJsonWithTimeout(`${rdapBase}/domain/${encodeURIComponent(apex)}`, 4000));
            if (rdapData) {
                const regEvent = rdapData.events?.find((e) => e.eventAction === "registration" && typeof e.eventDate === "string");
                if (regEvent?.eventDate) {
                    registrationDate = regEvent.eventDate.split("T")[0];
                }
                const expEvent = rdapData.events?.find((e) => e.eventAction === "expiration" && typeof e.eventDate === "string");
                if (expEvent?.eventDate) {
                    expirationDate = expEvent.eventDate.split("T")[0];
                }
                if (Array.isArray(rdapData.status)) {
                    rdapStatuses = rdapData.status.slice(0, 6).map(String);
                }
                if (Array.isArray(rdapData.nameservers)) {
                    nameservers = rdapData.nameservers
                        .map((n) => n.ldhName)
                        .filter((s) => typeof s === "string" && s.length > 0)
                        .slice(0, 4);
                }
                const registrarEntity = rdapData.entities?.find((ent) => Array.isArray(ent.roles) && ent.roles.includes("registrar"));
                if (registrarEntity && Array.isArray(registrarEntity.vcardArray?.[1])) {
                    const props = registrarEntity.vcardArray[1];
                    const fnProp = props.find((p) => Array.isArray(p) && p[0] === "fn");
                    if (fnProp && typeof fnProp[3] === "string") {
                        registrar = fnProp[3];
                    }
                }
            }
        }
        catch (err) {
            logger.warn("RDAP lookup skipped:", err);
        }
    }
    if (!dnsResolved && !registrationDate && !registrar && mxRecords.length === 0) {
        return {
            status: "unavailable",
            sanitizedUrl,
            note: "DNS/RDAP telemetry was unavailable or domain record does not resolve.",
        };
    }
    const summaryParts = [];
    if (dnsResolved && resolvedIps.length > 0)
        summaryParts.push(`DNS A=${resolvedIps[0]}`);
    if (ipv6Addresses.length > 0)
        summaryParts.push(`AAAA=${ipv6Addresses[0]}`);
    if (mxRecords.length > 0)
        summaryParts.push(`MX=${mxRecords.length}`);
    if (registrationDate)
        summaryParts.push(`Registered=${registrationDate}`);
    if (registrar)
        summaryParts.push(`Registrar=${registrar}`);
    return {
        status: "completed",
        sanitizedUrl,
        dnsResolved,
        resolvedIps: resolvedIps.slice(0, 3),
        ipv6Addresses: ipv6Addresses.length ? ipv6Addresses : undefined,
        cnameRecords: cnameRecords.length ? cnameRecords : undefined,
        mxRecords: mxRecords.length ? mxRecords : undefined,
        txtRecords: txtRecords.length ? txtRecords : undefined,
        registrar,
        registrationDate,
        expirationDate,
        rdapStatuses: rdapStatuses.length ? rdapStatuses : undefined,
        nameservers: nameservers.length ? nameservers : undefined,
        ssrfBlocked: false,
        note: summaryParts.length > 0 ? summaryParts.join(" | ") : "External domain check completed.",
    };
}
//# sourceMappingURL=urlIntel.js.map