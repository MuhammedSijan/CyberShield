import * as logger from "firebase-functions/logger";

export interface DomainIntelResult {
  status: "completed" | "blocked_ssrf" | "unavailable";
  sanitizedUrl: string;
  dnsResolved?: boolean;
  resolvedIps?: string[];
  registrar?: string;
  registrationDate?: string;
  ssrfBlocked?: boolean;
  ssrfReason?: string;
  note: string;
}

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

const SENSITIVE_PATH_PREFIX_RE =
  /(\/(?:reset[-_]?password|verify[-_]?(?:email|token|account)?|auth\/callback|magic[-_]?link|d|file\/d|share|invite)\/)([^/?#]{6,})/gi;

export function sanitizeUrlForExternal(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.username = "";
    parsed.password = "";
    parsed.hash = "";
    for (const [key, val] of Array.from(parsed.searchParams.entries())) {
      if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
        parsed.searchParams.set(key, "REDACTED");
      } else if (val.length >= 24 && /^[A-Za-z0-9._~+/=-]{24,}$/.test(val)) {
        parsed.searchParams.set(key, "REDACTED_TOKEN");
      }
    }
    parsed.pathname = parsed.pathname
      .replace(SENSITIVE_PATH_PREFIX_RE, (_full, prefix: string) => `${prefix}REDACTED_ID`)
      .replace(/\/[A-Za-z0-9_-]{32,}(?=\/|$)/g, "/REDACTED_TOKEN");
    return parsed.toString();
  } catch {
    return rawUrl.slice(0, 256);
  }
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, "").trim().toLowerCase();
  if (!clean) return true;

  if (
    clean === "127.0.0.1" ||
    clean === "0.0.0.0" ||
    clean === "::1" ||
    clean === "::" ||
    clean === "localhost"
  ) {
    return true;
  }

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  const v4 = clean.startsWith("::ffff:") ? clean.slice(7) : clean;
  if (
    /^10\./.test(v4) ||
    /^127\./.test(v4) ||
    /^0\./.test(v4) ||
    /^169\.254\./.test(v4) ||
    /^192\.168\./.test(v4) ||
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(v4) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(v4)
  ) {
    return true;
  }

  if (clean.startsWith("fc") || clean.startsWith("fd") || clean.startsWith("fe80:")) {
    return true;
  }

  return false;
}

function isDisallowedHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  if (!lower) return true;
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower.endsWith(".localdomain")
  ) {
    return true;
  }
  return isPrivateOrReservedIp(lower);
}

function extractApexCandidate(hostname: string): string {
  const parts = hostname.toLowerCase().split(".").filter(Boolean);
  if (parts.length <= 2) return hostname.toLowerCase();
  const lastTwo = parts.slice(-2).join(".");
  if (
    parts.length >= 3 &&
    /^(co|com|org|net|gov|edu|ac)\.[a-z]{2}$/.test(lastTwo)
  ) {
    return parts.slice(-3).join(".");
  }
  return lastTwo;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 3500): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      redirect: "error",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function lookupDomainIntelligence(rawUrl: string): Promise<DomainIntelResult> {
  const sanitizedUrl = sanitizeUrlForExternal(rawUrl);
  let parsed: URL;

  try {
    parsed = new URL(rawUrl);
  } catch {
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
  const resolvedIps: string[] = isRawIp ? [hostname] : [];

  if (!isRawIp) {
    try {
      const dnsData = (await fetchJsonWithTimeout(
        `https://dns.google/resolve?name=${encodeURIComponent(hostname)}&type=A`,
        3000
      )) as { Status?: number; Answer?: Array<{ type?: number; data?: string }> } | null;

      if (dnsData && dnsData.Status === 0 && Array.isArray(dnsData.Answer)) {
        const aRecords = dnsData.Answer.filter((a) => a.type === 1 && typeof a.data === "string").map(
          (a) => String(a.data)
        );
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
        dnsResolved = resolvedIps.length > 0;
      }
    } catch (err) {
      logger.warn("DoH lookup failed:", err);
    }
  }

  let registrar: string | undefined;
  let registrationDate: string | undefined;

  if (!isRawIp) {
    try {
      const apex = extractApexCandidate(hostname);
      const rdapData = (await fetchJsonWithTimeout(
        `https://rdap.org/domain/${encodeURIComponent(apex)}`,
        3500
      )) as {
        events?: Array<{ eventAction?: string; eventDate?: string }>;
        entities?: Array<{ roles?: string[]; vcardArray?: unknown[] }>;
      } | null;

      if (rdapData) {
        const regEvent = rdapData.events?.find(
          (e) => e.eventAction === "registration" && typeof e.eventDate === "string"
        );
        if (regEvent?.eventDate) {
          registrationDate = regEvent.eventDate.split("T")[0];
        }

        const registrarEntity = rdapData.entities?.find(
          (ent) => Array.isArray(ent.roles) && ent.roles.includes("registrar")
        );
        if (registrarEntity && Array.isArray(registrarEntity.vcardArray?.[1])) {
          const props = registrarEntity.vcardArray[1] as Array<unknown[]>;
          const fnProp = props.find((p) => Array.isArray(p) && p[0] === "fn");
          if (fnProp && typeof fnProp[3] === "string") {
            registrar = fnProp[3];
          }
        }
      }
    } catch (err) {
      logger.warn("RDAP lookup skipped:", err);
    }
  }

  if (!dnsResolved && !registrationDate && !registrar) {
    return {
      status: "unavailable",
      sanitizedUrl,
      note: "DNS/RDAP telemetry was unavailable or timed out.",
    };
  }

  const summaryParts: string[] = [];
  if (dnsResolved && resolvedIps.length > 0) summaryParts.push(`DNS A=${resolvedIps[0]}`);
  if (registrationDate) summaryParts.push(`Registered=${registrationDate}`);
  if (registrar) summaryParts.push(`Registrar=${registrar}`);

  return {
    status: "completed",
    sanitizedUrl,
    dnsResolved,
    resolvedIps: resolvedIps.slice(0, 3),
    registrar,
    registrationDate,
    ssrfBlocked: false,
    note: summaryParts.length > 0 ? summaryParts.join(" | ") : "External domain check completed.",
  };
}
