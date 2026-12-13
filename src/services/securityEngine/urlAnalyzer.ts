import type { SecurityAuditResult, SecurityFinding } from './types';
import { assessRisk } from './riskEngine';

const TARGETED_BRANDS = [
  { name: 'paypal', variants: ['paypa1', 'paypai', 'pay-pal', 'paypal-secure', 'paypal-update', 'paypal-verify'] },
  { name: 'google', variants: ['g00gle', 'g0ogle', 'googie', 'google-security', 'google-verify', 'accounts-google'] },
  { name: 'microsoft', variants: ['micr0soft', 'micro-soft', 'microsoft-verify', 'msft-login', 'office365-login'] },
  { name: 'apple', variants: ['app1e', 'apple-id-verify', 'apple-security', 'icloud-verify'] },
  { name: 'amazon', variants: ['amaz0n', 'amazon-support', 'amazon-security', 'amzn-verify'] },
  { name: 'netflix', variants: ['netfl1x', 'netfiix', 'netflix-verify', 'netflix-billing'] },
  { name: 'facebook', variants: ['faceb00k', 'face-book', 'fb-security'] },
  { name: 'chase', variants: ['chase-banking', 'chase-verify', 'chase-security'] },
];

const STANDARD_PORTS = new Set(['80', '443']);
const HIGH_RISK_PORTS = new Set(['21', '22', '23', '25', '110', '135', '139', '445', '1433', '3389']);

const SUSPICIOUS_PATH_KEYWORDS = [
  'login', 'signin', 'verify', 'verification', 'update-account', 'billing',
  'secure-portal', 'confirm', 'suspend', 'unlock', 'recovery', 'webscr',
];

const REDIRECT_PARAM_NAMES = new Set([
  'redirect', 'redirect_uri', 'redirect_url', 'next', 'url', 'target', 'dest',
  'destination', 'return', 'returnurl', 'return_to', 'continue', 'goto', 'out',
]);

const SENSITIVE_PARAM_NAMES = new Set([
  'password', 'passwd', 'pwd', 'secret', 'token', 'access_token', 'api_key',
  'apikey', 'auth', 'session', 'sessionid', 'otp', 'pin',
]);

function parseDomainParts(hostname: string): { subdomain: string; apexDomain: string; tld: string } {
  const parts = hostname.toLowerCase().split('.');
  if (parts.length <= 1) {
    return { subdomain: '', apexDomain: hostname, tld: '' };
  }

  const multiPartTlds = ['co.uk', 'gov.uk', 'ac.uk', 'com.au', 'net.au', 'co.nz', 'co.jp', 'com.br', 'co.in'];
  const lastTwo = parts.slice(-2).join('.');

  let apexLength = 2;
  if (multiPartTlds.includes(lastTwo) && parts.length > 2) {
    apexLength = 3;
  }

  const apexParts = parts.slice(-apexLength);
  const subdomainParts = parts.slice(0, -apexLength);

  return {
    subdomain: subdomainParts.join('.'),
    apexDomain: apexParts.join('.'),
    tld: apexParts.slice(1).join('.'),
  };
}

/**
 * Evidence-based local URL Safety Analyzer.
 * External VirusTotal reputation checks are merged separately via riskEngine.mergeExternalVerification.
 */
export function analyzeUrlSafety(rawInput: string): SecurityAuditResult {
  const findings: SecurityFinding[] = [];
  const limitations: string[] = [
    'Local structural, protocol, and heuristic inspection performed in browser memory without visiting the target.',
    'HTTPS encryption only protects transport in transit and is NOT proof that a website is legitimate or safe.',
    'Live HTTP redirect chains and TLS certificate issuer validation cannot be performed from the browser sandbox due to CORS isolation.',
  ];

  const trimmed = rawInput.trim();

  if (!trimmed) {
    return {
      toolId: 'url-analyzer',
      toolName: 'URL Safety Analyzer',
      inputType: 'url',
      inputSummary: 'Empty input',
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      riskScore: 0,
      confidence: 100,
      findings: [
        {
          id: 'err_empty',
          title: 'Empty URL Provided',
          description: 'No URL text was provided for inspection.',
          severity: 'info',
          source: 'deterministic',
        },
      ],
      recommendedActions: ['Provide a valid URL address (e.g., https://example.com).'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Not performed (invalid input)',
      externalVerification: {
        provider: 'VirusTotal',
        status: 'not-applicable',
        summary: 'Skipped because no URL was provided.',
      },
      timestamp: new Date().toISOString(),
      errorReason: 'Empty URL string',
    };
  }

  let parsedUrl: URL;
  let hasExplicitProtocol = true;

  try {
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
      if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
        findings.push({
          id: 'proto_dangerous_scheme',
          title: 'Executable or Local URI Scheme Detected',
          description: 'The input uses a potentially dangerous URI scheme (javascript:, data:, vbscript:, or file:) capable of executing code or accessing local resources.',
          severity: 'critical',
          source: 'deterministic',
          evidence: trimmed.split(':')[0],
        });
        const assessed = assessRisk({ findings });
        return {
          toolId: 'url-analyzer',
          toolName: 'URL Safety Analyzer',
          inputType: 'url',
          inputSummary: trimmed.length > 70 ? `${trimmed.substring(0, 67)}...` : trimmed,
          overallStatus: assessed.overallStatus,
          riskLevel: assessed.riskLevel,
          riskScore: assessed.riskScore,
          confidence: 95,
          findings,
          recommendedActions: ['Do not open or paste this URI into a browser address bar.'],
          analysisLimitations: limitations,
          externalVerificationPerformed: false,
          externalVerificationStatus: 'Not applicable for non-HTTP scheme',
          externalVerification: {
            provider: 'None',
            status: 'not-applicable',
            summary: 'Non-HTTP URI scheme.',
          },
          timestamp: new Date().toISOString(),
        };
      }
      hasExplicitProtocol = false;
      parsedUrl = new URL(`https://${trimmed}`);
    } else {
      parsedUrl = new URL(trimmed);
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Invalid syntax';
    return {
      toolId: 'url-analyzer',
      toolName: 'URL Safety Analyzer',
      inputType: 'url',
      inputSummary: trimmed.length > 60 ? `${trimmed.substring(0, 60)}...` : trimmed,
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      riskScore: 0,
      confidence: 95,
      findings: [
        {
          id: 'url_syntax_invalid',
          title: 'Malformed URL Syntax',
          description: `The supplied URL string could not be parsed according to RFC 3986 standards: ${message}.`,
          severity: 'medium',
          source: 'deterministic',
          evidence: trimmed.substring(0, 120),
        },
      ],
      recommendedActions: [
        'Check for typos or invalid characters in the web address.',
        'Ensure the URL adheres to standard formatting (e.g., https://example.com).',
      ],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Not performed (malformed URL)',
      externalVerification: {
        provider: 'VirusTotal',
        status: 'not-applicable',
        summary: 'Skipped because URL syntax is invalid.',
      },
      timestamp: new Date().toISOString(),
      errorReason: 'Malformed URL syntax',
    };
  }

  const hostname = parsedUrl.hostname.toLowerCase();
  const protocol = parsedUrl.protocol.toLowerCase();
  const port = parsedUrl.port;
  const username = parsedUrl.username;
  const password = parsedUrl.password;
  const pathname = parsedUrl.pathname;
  const search = parsedUrl.search;

  let safeInputSummary = trimmed;
  if (username || password) {
    safeInputSummary = `${protocol}//[REDACTED_AUTH]@${hostname}${port ? `:${port}` : ''}${pathname}${search}`;
  }
  if (safeInputSummary.length > 75) {
    safeInputSummary = `${safeInputSummary.substring(0, 72)}...`;
  }

  // 1. Protocol Inspection (HTTPS is never treated as proof of safety)
  if (protocol === 'http:' && hasExplicitProtocol) {
    findings.push({
      id: 'proto_http_unencrypted',
      title: 'Unencrypted HTTP Protocol',
      description: 'The URL uses unencrypted HTTP. Data sent to this site can be intercepted or modified in transit.',
      severity: 'low',
      source: 'deterministic',
      evidence: protocol,
    });
  } else if (protocol !== 'http:' && protocol !== 'https:') {
    findings.push({
      id: 'proto_non_standard',
      title: `Non-Web Protocol (${protocol})`,
      description: `The URL specifies a non-standard protocol (${protocol}). Verify your system handles it safely.`,
      severity: 'medium',
      source: 'deterministic',
      evidence: protocol,
    });
  }

  // 2. Embedded Credentials Check
  if (username || password) {
    findings.push({
      id: 'cred_embedded_url',
      title: 'URL Contains Embedded Authentication Credentials',
      description: 'The URL includes userinfo (@) credentials. Phishing attacks use userinfo syntax (e.g., https://bank.com@attacker.tld) to obscure the true destination host.',
      severity: 'high',
      source: 'deterministic',
      evidence: `${username ? `user=${username}` : ''}${password ? ';pass=[REDACTED]' : ''}`,
    });
  }

  // 3. Port Inspection
  if (port) {
    if (HIGH_RISK_PORTS.has(port)) {
      findings.push({
        id: 'port_high_risk',
        title: `High-Risk Network Port (${port})`,
        description: `The URL explicitly targets port ${port}, typically reserved for administrative or file-transfer services rather than standard web browsing.`,
        severity: 'high',
        source: 'deterministic',
        evidence: `Port: ${port}`,
      });
    } else if (!STANDARD_PORTS.has(port)) {
      findings.push({
        id: 'port_unusual',
        title: `Non-Standard Web Port (${port})`,
        description: `The URL connects to port ${port} instead of standard ports 80 or 443.`,
        severity: 'low',
        source: 'deterministic',
        evidence: `Port: ${port}`,
      });
    }
  }

  // 4. IP-Based Hostname Inspection
  const isIpv4 = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(hostname);
  const isIpv6 = /^\[?[a-fA-F0-9:]+\]?$/.test(hostname) && hostname.includes(':');

  if (isIpv4 || isIpv6) {
    const isPrivateIpv4 =
      isIpv4 &&
      (hostname.startsWith('10.') ||
        hostname.startsWith('192.168.') ||
        /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname) ||
        hostname === '127.0.0.1');

    if (isPrivateIpv4) {
      findings.push({
        id: 'host_private_ip',
        title: 'Local / Private Network IP Address',
        description: 'The URL points to an internal private network address (RFC 1918 / loopback).',
        severity: 'info',
        source: 'deterministic',
        evidence: hostname,
      });
    } else {
      findings.push({
        id: 'host_raw_ip',
        title: 'Direct Numeric IP Address Host',
        description: 'The URL connects directly to a numeric IP address rather than a registered domain name, which is frequently used to evade domain-based reputation filters.',
        severity: 'medium',
        source: 'heuristic',
        evidence: hostname,
      });
    }
  }

  // 5. Domain Parsing & Deceptive Subdomains
  const { subdomain, apexDomain } = parseDomainParts(hostname);

  if (subdomain && !isIpv4 && !isIpv6) {
    const subParts = subdomain.split('.');

    if (subParts.length >= 3) {
      findings.push({
        id: 'host_excessive_subdomains',
        title: `Deep Subdomain Structure (${subParts.length} levels)`,
        description: `The hostname nests ${subParts.length} subdomain levels before the apex domain "${apexDomain}", a pattern often used to push the real domain out of mobile address bars.`,
        severity: 'low',
        source: 'heuristic',
        evidence: `Subdomain: ${subdomain}`,
      });
    }

    for (const brand of TARGETED_BRANDS) {
      const brandPattern = new RegExp(`\\b${brand.name}\\b`, 'i');
      if (brandPattern.test(subdomain) && !apexDomain.includes(brand.name)) {
        findings.push({
          id: `deceptive_subdomain_${brand.name}`,
          title: `Deceptive Subdomain: Brand Impersonation (${brand.name})`,
          description: `The subdomain references "${brand.name}", but the registered apex domain is "${apexDomain}".`,
          severity: 'high',
          source: 'heuristic',
          evidence: `Subdomain: ${subdomain} vs Apex: ${apexDomain}`,
        });
      }
    }
  }

  // 6. Lookalike Domain / Typosquatting Analysis (Apex Domain)
  const lowerApex = apexDomain.toLowerCase();
  for (const brand of TARGETED_BRANDS) {
    for (const variant of brand.variants) {
      if (lowerApex.includes(variant)) {
        findings.push({
          id: `typosquatting_${brand.name}`,
          title: `Lookalike Domain Pattern Target: ${brand.name.toUpperCase()}`,
          description: `The apex domain "${apexDomain}" matches typosquatting/lookalike variant "${variant}" targeting "${brand.name}".`,
          severity: 'high',
          source: 'heuristic',
          evidence: `Detected "${variant}" in "${apexDomain}"`,
        });
        break;
      }
    }
  }

  // 7. Internationalized Domain Names (IDN / Punycode) & Non-ASCII Homoglyphs
  if (hostname.includes('xn--')) {
    findings.push({
      id: 'idn_punycode',
      title: 'Internationalized Domain Name (Punycode)',
      description: 'The domain uses Punycode ("xn--"), encoding non-ASCII characters. Attackers sometimes abuse homoglyph characters (e.g., Cyrillic) to visually mimic trusted brands.',
      severity: 'medium',
      source: 'deterministic',
      evidence: hostname,
    });
  } else if (Array.from(rawInput).some((ch) => ch.charCodeAt(0) > 127)) {
    findings.push({
      id: 'idn_unicode_chars',
      title: 'Non-ASCII Characters in URL',
      description: 'The URL contains non-ASCII Unicode characters that may represent an internationalized domain or homoglyph spoofing attempt.',
      severity: 'medium',
      source: 'deterministic',
      evidence: hostname,
    });
  }

  // 8. Suspicious URL Parameters (Open Redirects, Exposed Tokens, Encoded Payloads)
  if (search) {
    const params = parsedUrl.searchParams;
    const redirectHits: string[] = [];
    const sensitiveHits: string[] = [];

    params.forEach((value, key) => {
      const kLower = key.toLowerCase();
      if (REDIRECT_PARAM_NAMES.has(kLower) && /https?:\/\/|\/\/|www\./i.test(value)) {
        redirectHits.push(`${key}=${value.substring(0, 60)}`);
      }
      if (SENSITIVE_PARAM_NAMES.has(kLower) && value.length > 0) {
        sensitiveHits.push(key);
      }
    });

    if (redirectHits.length > 0) {
      findings.push({
        id: 'param_open_redirect',
        title: 'Embedded Redirect Parameter in Query String',
        description: 'The URL contains a redirect/callback parameter pointing to another URL. Open redirects are frequently abused to bounce users from trusted domains to phishing pages.',
        severity: 'medium',
        source: 'heuristic',
        evidence: redirectHits.slice(0, 2).join('; '),
      });
    }

    if (sensitiveHits.length > 0) {
      findings.push({
        id: 'param_sensitive_query',
        title: 'Sensitive Credential/Token Parameter in URL Query',
        description: 'Passing passwords, secrets, or session tokens in URL query parameters exposes them in browser history, server logs, and HTTP Referer headers.',
        severity: 'medium',
        source: 'deterministic',
        evidence: `Parameters: ${sensitiveHits.join(', ')}`,
      });
    }
  }

  // 9. Suspicious Phishing Keywords in Untrusted Host/Path
  const pathAndHost = `${hostname}${pathname}`.toLowerCase();
  const matchedKeywords = SUSPICIOUS_PATH_KEYWORDS.filter((kw) => pathAndHost.includes(kw));
  if (matchedKeywords.length >= 2 && !findings.some((f) => f.severity === 'high' || f.severity === 'critical')) {
    findings.push({
      id: 'url_suspicious_keywords',
      title: 'Multiple Credential/Action Keywords in URL',
      description: `The URL combines multiple account-action terms (${matchedKeywords.slice(0, 4).join(', ')}), which warrants verifying domain ownership before entering credentials.`,
      severity: 'low',
      source: 'heuristic',
      evidence: matchedKeywords.slice(0, 4).join(', '),
    });
  }

  // 10. Null Bytes & Heavy Percent-Encoding
  if (/%00/i.test(rawInput)) {
    findings.push({
      id: 'enc_null_byte',
      title: 'Null Byte Injection Marker (%00)',
      description: 'The URL contains an encoded null byte (%00), often used in path traversal or parser-confusion attacks.',
      severity: 'critical',
      source: 'deterministic',
      evidence: '%00 detected in URL',
    });
  } else if (/(%[0-9a-fA-F]{2}){6,}/.test(rawInput)) {
    findings.push({
      id: 'enc_excessive_hex',
      title: 'Heavily Encoded URL String',
      description: 'The URL contains dense percent-encoding sequences that can obscure the destination path or query payload.',
      severity: 'low',
      source: 'heuristic',
      evidence: 'Dense percent-encoded hex sequence',
    });
  }

  const assessed = assessRisk({
    findings,
    externalVerification: {
      provider: 'VirusTotal',
      status: 'not-applicable',
      summary: 'Local static URL inspection only (external lookup pending or not requested).',
    },
  });

  const recommendedActions: string[] = [];
  if (assessed.riskLevel === 'High risk' || assessed.riskLevel === 'Confirmed malicious') {
    recommendedActions.push('Do NOT enter credentials, personal data, or payment information on this URL.');
    recommendedActions.push('Navigate to the intended service manually via a trusted bookmark or search.');
    if (findings.some((f) => f.id.startsWith('deceptive_subdomain') || f.id.startsWith('typosquatting'))) {
      recommendedActions.push('Compare the registered apex domain carefully against the official organization domain.');
    }
  } else if (assessed.riskLevel === 'Suspicious') {
    recommendedActions.push(`Verify that "${apexDomain}" is the official domain before authenticating or submitting data.`);
    recommendedActions.push('Inspect any redirect query parameters before clicking.');
  } else if (assessed.riskLevel === 'Low risk') {
    if (findings.some((f) => f.id === 'proto_http_unencrypted')) {
      recommendedActions.push('Avoid submitting sensitive information over unencrypted HTTP.');
    }
    recommendedActions.push('Confirm domain legitimacy independently; HTTPS alone does not guarantee site trustworthiness.');
  } else {
    recommendedActions.push('No obvious structural anomalies were flagged locally.');
    recommendedActions.push('Always verify the apex domain and combine local checks with VirusTotal reputation results when online.');
  }

  return {
    toolId: 'url-analyzer',
    toolName: 'URL Safety Analyzer',
    inputType: 'url',
    inputSummary: safeInputSummary,
    overallStatus: assessed.overallStatus,
    riskLevel: assessed.riskLevel,
    riskScore: assessed.riskScore,
    confidence: assessed.confidence,
    findings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    externalVerificationStatus: 'Local analysis completed; external VirusTotal lookup not yet run.',
    timestamp: new Date().toISOString(),
    rawDetails: {
      normalizedUrl: parsedUrl.toString(),
      hostname,
      protocol,
      port: port || (protocol === 'https:' ? '443' : '80'),
      subdomain,
      apexDomain,
      hasExplicitProtocol,
      isIpAddress: isIpv4 || isIpv6,
      scoreBreakdown: assessed.scoreBreakdown,
    },
  };
}
