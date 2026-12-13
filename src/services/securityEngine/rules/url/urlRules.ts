import type { SecurityRuleDefinition } from '../../core/ruleTypes';

export const URL_RULES_VERSION = '2.1.0';

export interface UrlInspectionContext {
  rawInput: string;
  normalizedUrl: string;
  protocol: string;
  hasExplicitProtocol: boolean;
  hostname: string;
  port: string;
  username: string;
  password: string;
  pathname: string;
  search: string;
  searchParams: URLSearchParams;
  subdomain: string;
  apexDomain: string;
  publicSuffix: string;
  isIcann: boolean;
  isIpv4: boolean;
  isIpv6: boolean;
  isPrivateOrLoopbackIp: boolean;
}

const STANDARD_PORTS = new Set(['80', '443']);
const HIGH_RISK_PORTS = new Set([
  '21', '22', '23', '25', '110', '135', '139', '445', '1433', '3306', '3389', '5900',
]);

const URL_SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'is.gd', 'cutt.ly', 'rb.gy',
  'ow.ly', 'shorturl.at', 'rebrand.ly', 'tiny.cc', 'buff.ly', 'soo.gd',
]);

const TARGETED_BRANDS: Array<{ name: string; officialDomains: string[]; variants: string[] }> = [
  { name: 'paypal', officialDomains: ['paypal.com'], variants: ['paypa1', 'paypai', 'pay-pal', 'paypal-secure', 'paypal-update', 'paypal-verify'] },
  { name: 'google', officialDomains: ['google.com', 'youtube.com', 'gmail.com'], variants: ['g00gle', 'g0ogle', 'googie', 'google-security', 'google-verify', 'accounts-google'] },
  { name: 'microsoft', officialDomains: ['microsoft.com', 'live.com', 'outlook.com', 'office.com', 'azure.com'], variants: ['micr0soft', 'micro-soft', 'microsoft-verify', 'msft-login', 'office365-login'] },
  { name: 'apple', officialDomains: ['apple.com', 'icloud.com'], variants: ['app1e', 'apple-id-verify', 'apple-security', 'icloud-verify'] },
  { name: 'amazon', officialDomains: ['amazon.com', 'amazon.in', 'amazon.co.uk', 'aws.amazon.com'], variants: ['amaz0n', 'amazon-support', 'amazon-security', 'amzn-verify'] },
  { name: 'netflix', officialDomains: ['netflix.com'], variants: ['netfl1x', 'netfiix', 'netflix-verify', 'netflix-billing'] },
  { name: 'facebook', officialDomains: ['facebook.com', 'fb.com', 'meta.com'], variants: ['faceb00k', 'face-book', 'fb-security'] },
  { name: 'chase', officialDomains: ['chase.com'], variants: ['chase-banking', 'chase-verify', 'chase-security'] },
  { name: 'sbi', officialDomains: ['onlinesbi.sbi', 'sbi.co.in'], variants: ['sbi-kyc', 'onlinesbi-verify', 'sbi-update'] },
  { name: 'hdfc', officialDomains: ['hdfcbank.com'], variants: ['hdfc-kyc', 'hdfc-verify', 'hdfcbank-update'] },
  { name: 'icici', officialDomains: ['icicibank.com'], variants: ['icici-kyc', 'icicibank-verify'] },
  { name: 'paytm', officialDomains: ['paytm.com'], variants: ['paytm-kyc', 'paytm-verify', 'paytm-reward'] },
];

const REDIRECT_PARAM_NAMES = new Set([
  'redirect', 'redirect_uri', 'redirect_url', 'next', 'url', 'target', 'dest',
  'destination', 'return', 'returnurl', 'return_to', 'continue', 'goto', 'out',
]);

const SENSITIVE_PARAM_NAMES = new Set([
  'password', 'passwd', 'pwd', 'secret', 'token', 'access_token', 'api_key',
  'apikey', 'auth', 'session', 'sessionid', 'otp', 'pin',
]);

const SUSPICIOUS_PATH_KEYWORDS = [
  'login', 'signin', 'verify', 'verification', 'update-account', 'billing',
  'secure-portal', 'confirm', 'suspend', 'unlock', 'recovery', 'webscr', 'kyc',
];

function hasMixedScripts(input: string): { mixed: boolean; scripts: string[] } {
  const scripts = new Set<string>();
  for (const ch of input) {
    const code = ch.codePointAt(0) ?? 0;
    if ((code >= 0x0041 && code <= 0x005a) || (code >= 0x0061 && code <= 0x007a)) {
      scripts.add('Latin');
    } else if (code >= 0x0400 && code <= 0x04ff) {
      scripts.add('Cyrillic');
    } else if (code >= 0x0370 && code <= 0x03ff) {
      scripts.add('Greek');
    }
  }
  return { mixed: scripts.size >= 2, scripts: Array.from(scripts) };
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

export const URL_SECURITY_RULES: SecurityRuleDefinition<UrlInspectionContext>[] = [
  {
    id: 'url.protocol.http_unencrypted',
    name: 'Unencrypted HTTP Protocol',
    category: 'url',
    description: 'The URL uses unencrypted HTTP. Data transmitted over plain HTTP can be observed or modified in transit.',
    severity: 'low',
    source: 'deterministic',
    weight: 8,
    version: URL_RULES_VERSION,
    remediation: 'Avoid entering credentials or sensitive form inputs over unencrypted HTTP.',
    evaluate: (ctx) =>
      ctx.protocol === 'http:' && ctx.hasExplicitProtocol
        ? { evidence: ctx.protocol }
        : null,
  },
  {
    id: 'url.protocol.non_standard_scheme',
    name: 'Non-HTTP Protocol Scheme',
    category: 'url',
    description: 'The URL specifies a non-standard URI scheme rather than HTTP/HTTPS.',
    severity: 'medium',
    source: 'deterministic',
    weight: 22,
    version: URL_RULES_VERSION,
    remediation: 'Confirm your device intentionally expects this protocol handler before invoking it.',
    evaluate: (ctx) =>
      ctx.protocol !== 'http:' && ctx.protocol !== 'https:'
        ? { evidence: ctx.protocol, overrideTitle: `Non-Web Protocol (${ctx.protocol})` }
        : null,
  },
  {
    id: 'url.auth.embedded_userinfo',
    name: 'URL Contains Embedded Authentication Credentials',
    category: 'url',
    description: 'Includes userinfo (@) credentials inside the URL authority. Phishing URLs use syntax like https://trusted-brand.com@attacker.example to disguise the real host.',
    severity: 'high',
    source: 'deterministic',
    weight: 42,
    version: URL_RULES_VERSION,
    remediation: 'Verify the actual hostname after the @ sign and never submit passwords embedded in URLs.',
    evaluate: (ctx) =>
      ctx.username || ctx.password
        ? {
            evidence: `${ctx.username ? `user=${ctx.username}` : ''}${ctx.password ? ';pass=[REDACTED]' : ''}`,
          }
        : null,
  },
  {
    id: 'url.network.port',
    name: 'Unusual or Administrative Network Port',
    category: 'url',
    description: 'The URL specifies an explicit non-standard port instead of standard HTTP/HTTPS ports 80 or 443.',
    severity: 'low',
    source: 'deterministic',
    weight: 8,
    version: URL_RULES_VERSION,
    remediation: 'Verify the service expects direct access on this port before connecting.',
    evaluate: (ctx) => {
      if (!ctx.port) return null;
      if (HIGH_RISK_PORTS.has(ctx.port)) {
        return {
          evidence: `Port: ${ctx.port}`,
          overrideSeverity: 'high',
          overrideTitle: `High-Risk Network Port (${ctx.port})`,
          overrideDescription: `Explicitly targets administrative or file-sharing port ${ctx.port} rather than web traffic.`,
        };
      }
      if (!STANDARD_PORTS.has(ctx.port)) {
        return {
          evidence: `Port: ${ctx.port}`,
          overrideTitle: `Non-Standard Web Port (${ctx.port})`,
        };
      }
      return null;
    },
  },
  {
    id: 'url.host.ip_address',
    name: 'IP Address Hostname',
    category: 'url',
    description: 'Uses a numeric IP address rather than a registered domain name.',
    severity: 'medium',
    source: 'heuristic',
    weight: 20,
    version: URL_RULES_VERSION,
    remediation: 'Verify why the endpoint avoids a standard domain name and whether TLS certificates match.',
    evaluate: (ctx) => {
      if (!ctx.isIpv4 && !ctx.isIpv6) return null;
      if (ctx.isPrivateOrLoopbackIp) {
        return {
          evidence: ctx.hostname,
          overrideSeverity: 'info',
          overrideTitle: 'Local / Private Network IP Address',
          overrideDescription: 'Points to a private RFC 1918, loopback, or link-local IP address (blocked from external server lookups for SSRF safety).',
        };
      }
      return {
        evidence: ctx.hostname,
        overrideTitle: 'Direct Numeric IP Address Host',
        overrideDescription: 'Connects directly to a public numeric IP address rather than a registered domain name, which is frequently used to bypass domain filters.',
      };
    },
  },
  {
    id: 'url.host.shortener',
    name: 'URL Shortening Service Detected',
    category: 'url',
    description: 'Uses a link shortener domains where the final destination cannot be inferred until redirected.',
    severity: 'low',
    source: 'deterministic',
    weight: 10,
    version: URL_RULES_VERSION,
    remediation: 'Inspect shortened links via a preview service or confirm sender identity before opening.',
    evaluate: (ctx) =>
      URL_SHORTENERS.has(ctx.apexDomain) || URL_SHORTENERS.has(ctx.hostname)
        ? { evidence: ctx.hostname }
        : null,
  },
  {
    id: 'url.host.excessive_subdomains',
    name: 'Deep Subdomain Nesting',
    category: 'url',
    description: 'Deep subdomain hierarchy may push the true registered apex domain out of view on mobile screens.',
    severity: 'low',
    source: 'heuristic',
    weight: 10,
    version: URL_RULES_VERSION,
    remediation: 'Read the registered apex domain immediately before the public suffix.',
    evaluate: (ctx) => {
      if (!ctx.subdomain || ctx.isIpv4 || ctx.isIpv6) return null;
      const parts = ctx.subdomain.split('.').filter(Boolean);
      return parts.length >= 3
        ? {
            evidence: `Subdomain: ${ctx.subdomain} (Apex: ${ctx.apexDomain})`,
            overrideTitle: `Deep Subdomain Structure (${parts.length} levels)`,
          }
        : null;
    },
  },
  {
    id: 'url.impersonation.deceptive_subdomain',
    name: 'Deceptive Subdomain Brand Impersonation',
    category: 'url',
    description: 'A known brand name appears inside a subdomain while the actual registered domain belongs to another owner.',
    severity: 'high',
    source: 'heuristic',
    weight: 42,
    version: URL_RULES_VERSION,
    remediation: 'Do not trust subdomains containing brand names when the apex domain is unrelated.',
    evaluate: (ctx) => {
      if (!ctx.subdomain || ctx.isIpv4 || ctx.isIpv6) return null;
      const matches: Array<{ evidence: string; overrideTitle: string; overrideDescription: string; dedupeKey: string }> = [];
      for (const brand of TARGETED_BRANDS) {
        if (brand.officialDomains.includes(ctx.apexDomain)) continue;
        const brandRe = new RegExp(`\\b${brand.name}\\b`, 'i');
        if (brandRe.test(ctx.subdomain)) {
          matches.push({
            dedupeKey: `deceptive_sub_${brand.name}`,
            overrideTitle: `Deceptive Subdomain: Brand Impersonation (${brand.name})`,
            overrideDescription: `Subdomain references "${brand.name}", while the registered apex domain is "${ctx.apexDomain}".`,
            evidence: `Subdomain: ${ctx.subdomain} vs Apex: ${ctx.apexDomain}`,
          });
        }
      }
      return matches.length > 0 ? matches : null;
    },
  },
  {
    id: 'url.impersonation.lookalike_apex',
    name: 'Lookalike / Typosquatting Apex Domain',
    category: 'url',
    description: 'The registered apex domain resembles a frequently impersonated brand through character substitution or typos.',
    severity: 'high',
    source: 'heuristic',
    weight: 42,
    version: URL_RULES_VERSION,
    remediation: 'Compare the domain spelling carefully against official bookmarks.',
    evaluate: (ctx) => {
      if (!ctx.apexDomain || ctx.isIpv4 || ctx.isIpv6) return null;
      const apexLabel = ctx.apexDomain.split('.')[0]?.toLowerCase() || '';

      for (const brand of TARGETED_BRANDS) {
        if (brand.officialDomains.includes(ctx.apexDomain)) continue;
        for (const variant of brand.variants) {
          if (ctx.apexDomain.includes(variant)) {
            return {
              dedupeKey: `typosquat_${brand.name}`,
              overrideTitle: `Lookalike Domain Pattern Target: ${brand.name.toUpperCase()}`,
              overrideDescription: `Registered domain "${ctx.apexDomain}" matches lookalike pattern "${variant}" targeting "${brand.name}".`,
              evidence: `Detected "${variant}" in "${ctx.apexDomain}"`,
            };
          }
        }
        // Check Levenshtein distance = 1 only for longer distinctive brand names (>= 6 chars)
        if (
          brand.name.length >= 6 &&
          apexLabel.length >= 5 &&
          Math.abs(apexLabel.length - brand.name.length) <= 1 &&
          levenshteinDistance(apexLabel, brand.name) === 1
        ) {
          return {
            dedupeKey: `levenshtein_${brand.name}`,
            overrideTitle: `Lookalike Domain Typo Target: ${brand.name.toUpperCase()}`,
            overrideDescription: `Apex label "${apexLabel}" is 1 edit distance from "${brand.name}" while not belonging to an official ${brand.name} domain.`,
            evidence: `Apex "${ctx.apexDomain}" vs Brand "${brand.name}"`,
          };
        }
      }
      return null;
    },
  },
  {
    id: 'url.idn.punycode_or_homoglyph',
    name: 'IDN Punycode / Homoglyph Indicators',
    category: 'url',
    description: 'Contains Punycode ("xn--") or non-ASCII / mixed-script Unicode characters that can visually mimic Latin domains.',
    severity: 'medium',
    source: 'deterministic',
    weight: 22,
    version: URL_RULES_VERSION,
    remediation: 'Inspect the Punycode-decoded label carefully to ensure characters are not visually substituted from another script.',
    evaluate: (ctx) => {
      const mixed = hasMixedScripts(ctx.rawInput);
      if (mixed.mixed) {
        return {
          overrideSeverity: 'high',
          overrideTitle: `Mixed-Script Homoglyph Risk (${mixed.scripts.join(' + ')})`,
          overrideDescription: `Domain/URL mixes multiple Unicode character scripts (${mixed.scripts.join(' and ')}), a strong homograph spoofing indicator.`,
          evidence: ctx.hostname,
        };
      }
      if (ctx.hostname.includes('xn--')) {
        return {
          overrideTitle: 'Internationalized Domain Name (Punycode)',
          overrideDescription: 'Domain uses Punycode ("xn--"), encoding non-ASCII Unicode labels.',
          evidence: ctx.hostname,
        };
      }
      if (Array.from(ctx.rawInput).some((ch) => (ch.codePointAt(0) ?? 0) > 127)) {
        return {
          overrideTitle: 'Non-ASCII Characters in URL',
          overrideDescription: 'Contains non-ASCII Unicode characters that may encode an IDN host.',
          evidence: ctx.hostname,
        };
      }
      return null;
    },
  },
  {
    id: 'url.query.open_redirect',
    name: 'Embedded Redirect Parameter in Query String',
    category: 'url',
    description: 'Query parameters contain an embedded destination URL, a pattern commonly used in open-redirect phishing flows.',
    severity: 'medium',
    source: 'heuristic',
    weight: 20,
    version: URL_RULES_VERSION,
    remediation: 'Verify where redirect parameters forward you before following the link.',
    evaluate: (ctx) => {
      if (!ctx.search) return null;
      const hits: string[] = [];
      ctx.searchParams.forEach((value, key) => {
        if (REDIRECT_PARAM_NAMES.has(key.toLowerCase()) && /https?:\/\/|\/\/|www\./i.test(value)) {
          hits.push(`${key}=${value.slice(0, 60)}`);
        }
      });
      return hits.length > 0 ? { evidence: hits.slice(0, 2).join('; ') } : null;
    },
  },
  {
    id: 'url.query.sensitive_params',
    name: 'Sensitive Credential/Token Parameter in URL Query',
    category: 'url',
    description: 'Query string contains password, secret, OTP, or session token parameters which leak into browser history and HTTP server/referrer logs.',
    severity: 'medium',
    source: 'deterministic',
    weight: 20,
    version: URL_RULES_VERSION,
    remediation: 'Avoid passing tokens or secrets in URL query parameters; use request headers or POST bodies.',
    evaluate: (ctx) => {
      if (!ctx.search) return null;
      const hits: string[] = [];
      ctx.searchParams.forEach((value, key) => {
        if (SENSITIVE_PARAM_NAMES.has(key.toLowerCase()) && value.length > 0) {
          hits.push(key);
        }
      });
      return hits.length > 0 ? { evidence: `Parameters: ${hits.join(', ')}` } : null;
    },
  },
  {
    id: 'url.encoding.null_or_hex',
    name: 'URL Encoding Anomaly',
    category: 'url',
    description: 'Contains encoded null bytes (%00) or dense percent-encoded hex sequences.',
    severity: 'low',
    source: 'deterministic',
    weight: 10,
    version: URL_RULES_VERSION,
    remediation: 'Treat heavily obfuscated URLs cautiously until decoded.',
    evaluate: (ctx) => {
      if (/%00/i.test(ctx.rawInput)) {
        return {
          overrideSeverity: 'critical',
          overrideTitle: 'Null Byte Injection Marker (%00)',
          overrideDescription: 'Contains encoded %00 null byte markers commonly used to exploit path parsers.',
          evidence: '%00 detected',
        };
      }
      if (/(%[0-9a-fA-F]{2}){6,}/.test(ctx.rawInput)) {
        return {
          overrideTitle: 'Heavily Encoded URL String',
          evidence: 'Dense percent-encoded hex sequence',
        };
      }
      return null;
    },
  },
  {
    id: 'url.path.action_keywords',
    name: 'Multiple Credential/Action Keywords in URL',
    category: 'url',
    description: 'Combines multiple account/verification terms in host/path segments.',
    severity: 'low',
    source: 'heuristic',
    weight: 10,
    version: URL_RULES_VERSION,
    remediation: 'Verify domain ownership carefully before entering credentials.',
    evaluate: (ctx) => {
      const pathAndHost = `${ctx.hostname}${ctx.pathname}`.toLowerCase();
      const matched = SUSPICIOUS_PATH_KEYWORDS.filter((kw) => pathAndHost.includes(kw));
      return matched.length >= 2
        ? { evidence: matched.slice(0, 4).join(', ') }
        : null;
    },
  },
];
