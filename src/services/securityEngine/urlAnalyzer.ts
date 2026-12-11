import type { SecurityAuditResult, SecurityFinding, RiskLevel } from './types';

// Common legitimate high-profile brands frequently targeted by typosquatting / homoglyphs
const TARGETED_BRANDS = [
  { name: 'paypal', variants: ['paypa1', 'paypaI', 'pay-pal', 'paypal-secure', 'paypal-update'] },
  { name: 'google', variants: ['g00gle', 'g0ogle', 'googie', 'google-security', 'google-verify'] },
  { name: 'microsoft', variants: ['micr0soft', 'micro-soft', 'microsoft-verify', 'msft-login'] },
  { name: 'apple', variants: ['app1e', 'apple-id-verify', 'apple-security'] },
  { name: 'amazon', variants: ['amaz0n', 'amazon-support', 'amazon-security'] },
  { name: 'netflix', variants: ['netfl1x', 'netfIix', 'netflix-verify'] },
  { name: 'facebook', variants: ['faceb00k', 'face-book'] }
];

// Standard web ports
const STANDARD_PORTS = new Set(['80', '443']);

// High risk ports often associated with malicious proxies or administrative services
const HIGH_RISK_PORTS = new Set(['21', '22', '23', '25', '110', '135', '139', '445', '1433', '3389']);

/**
 * Extracts apex domain and registered domain from hostname.
 * Handles common two-part TLDs (e.g. .co.uk, .com.au, .gov.uk)
 */
function parseDomainParts(hostname: string): { subdomain: string; apexDomain: string; tld: string } {
  const parts = hostname.toLowerCase().split('.');
  if (parts.length <= 1) {
    return { subdomain: '', apexDomain: hostname, tld: '' };
  }

  const multiPartTlds = ['co.uk', 'gov.uk', 'ac.uk', 'com.au', 'net.au', 'co.nz', 'co.jp', 'com.br'];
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
    tld: apexParts.slice(1).join('.')
  };
}

/**
 * Robust, evidence-based URL Safety Analyzer
 */
export function analyzeUrlSafety(rawInput: string): SecurityAuditResult {
  const findings: SecurityFinding[] = [];
  const limitations: string[] = [
    'Static structural and heuristic analysis performed locally in client sandbox.',
    'Live DNS resolution and TLS certificate chains require server-side threat intelligence connectivity.'
  ];

  const trimmed = rawInput.trim();

  // Basic empty check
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
          source: 'deterministic'
        }
      ],
      recommendedActions: ['Provide a valid URL address (e.g. https://example.com).'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      timestamp: new Date().toISOString(),
      errorReason: 'Empty URL string'
    };
  }

  // Check URL syntax with platform URL API
  let parsedUrl: URL;
  let hasExplicitProtocol = true;

  try {
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
      hasExplicitProtocol = false;
      // Prepend https:// for parsing
      parsedUrl = new URL(`https://${trimmed}`);
    } else {
      parsedUrl = new URL(trimmed);
    }
  } catch (err: any) {
    return {
      toolId: 'url-analyzer',
      toolName: 'URL Safety Analyzer',
      inputType: 'url',
      inputSummary: trimmed.length > 60 ? `${trimmed.substring(0, 60)}...` : trimmed,
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      riskScore: 30,
      confidence: 90,
      findings: [
        {
          id: 'url_syntax_invalid',
          title: 'Malformed URL Syntax',
          description: `The supplied URL string could not be parsed according to RFC 3986 standards: ${err.message || 'Invalid syntax'}.`,
          severity: 'medium',
          source: 'deterministic',
          evidence: trimmed
        }
      ],
      recommendedActions: [
        'Check for typos or invalid characters in the web address.',
        'Ensure the URL adheres to standard formatting.'
      ],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      timestamp: new Date().toISOString(),
      errorReason: 'Malformed URL syntax'
    };
  }

  const hostname = parsedUrl.hostname.toLowerCase();
  const protocol = parsedUrl.protocol.toLowerCase();
  const port = parsedUrl.port;
  const username = parsedUrl.username;
  const password = parsedUrl.password;
  const pathname = parsedUrl.pathname;
  const search = parsedUrl.search;

  // Mask any credentials in input summary
  let safeInputSummary = trimmed;
  if (username || password) {
    safeInputSummary = `${protocol}//[REDACTED_AUTH]@${hostname}${port ? `:${port}` : ''}${pathname}${search}`;
  }
  if (safeInputSummary.length > 70) {
    safeInputSummary = `${safeInputSummary.substring(0, 67)}...`;
  }

  // 1. Protocol Inspection
  if (protocol === 'http:' && hasExplicitProtocol) {
    findings.push({
      id: 'proto_http_unencrypted',
      title: 'Unencrypted HTTP Protocol',
      description: 'The URL uses unencrypted HTTP. Data sent to this site is vulnerable to eavesdropping and manipulation by third parties on the network.',
      severity: 'low',
      source: 'deterministic',
      evidence: protocol
    });
  } else if (protocol !== 'http:' && protocol !== 'https:') {
    findings.push({
      id: 'proto_non_standard',
      title: `Unusual Protocol (${protocol})`,
      description: `The URL specifies a non-web protocol (${protocol}). Verify that your device handles this protocol safely.`,
      severity: 'medium',
      source: 'deterministic',
      evidence: protocol
    });
  }

  // 2. Embedded Credentials Check
  if (username || password) {
    findings.push({
      id: 'cred_embedded_url',
      title: 'URL Contains Embedded Authentication Credentials',
      description: 'The URL includes username or password components in userinfo format. This technique is frequently used in phishing attacks to confuse users about the actual destination hostname.',
      severity: 'high',
      source: 'deterministic',
      evidence: `${username ? `user=${username}` : ''}${password ? ';pass=[REDACTED]' : ''}`
    });
  }

  // 3. Port Inspection
  if (port) {
    if (HIGH_RISK_PORTS.has(port)) {
      findings.push({
        id: 'port_high_risk',
        title: `High-Risk Network Port (${port})`,
        description: `The URL explicitly routes traffic to port ${port}, which is commonly reserved for administrative or backend services rather than public websites.`,
        severity: 'high',
        source: 'deterministic',
        evidence: `Port: ${port}`
      });
    } else if (!STANDARD_PORTS.has(port)) {
      findings.push({
        id: 'port_unusual',
        title: `Non-Standard Web Port (${port})`,
        description: `The URL connects to port ${port} instead of standard web ports (80/443). Confirm this destination is intentional.`,
        severity: 'low',
        source: 'deterministic',
        evidence: `Port: ${port}`
      });
    }
  }

  // 4. IP-Based Hostname Inspection
  const isIpv4 = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(hostname);
  const isIpv6 = /^\[?[a-fA-F0-9:]+\]?$/.test(hostname) && hostname.includes(':');
  
  if (isIpv4 || isIpv6) {
    // Check if private IP
    const isPrivateIpv4 = isIpv4 && (
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.') ||
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname) ||
      hostname === '127.0.0.1'
    );

    if (isPrivateIpv4) {
      findings.push({
        id: 'host_private_ip',
        title: 'Local / Private Network IP Address',
        description: 'The URL points to an internal private network address. This is typically used for router consoles or local development environments.',
        severity: 'info',
        source: 'deterministic',
        evidence: hostname
      });
    } else {
      findings.push({
        id: 'host_raw_ip',
        title: 'Direct Numeric IP Address Host',
        description: 'The URL connects directly to an IP address without a domain name. Legitimate web services generally use registered domain names. Attackers often use direct IP hosts to bypass domain reputation checks.',
        severity: 'medium',
        source: 'heuristic',
        evidence: hostname
      });
    }
  }

  // 5. Domain Parsing & Deceptive Subdomains
  const { subdomain, apexDomain } = parseDomainParts(hostname);

  if (subdomain) {
    const subParts = subdomain.split('.');
    
    // Check for excessive subdomain nesting (e.g., a.b.c.d.example.com)
    if (subParts.length >= 3) {
      findings.push({
        id: 'host_excessive_subdomains',
        title: `Deep Subdomain Structure (${subParts.length} levels)`,
        description: `The hostname has ${subParts.length} nested subdomain levels. Complex subdomain chaining is sometimes used to obfuscate the real apex domain.`,
        severity: 'low',
        source: 'heuristic',
        evidence: `Subdomain: ${subdomain}`
      });
    }

    // Check for deceptive brand names placed in subdomains!
    // E.g. paypal.com.attacker.com or google.com-login.attacker.org
    for (const brand of TARGETED_BRANDS) {
      const brandPattern = new RegExp(`\\b${brand.name}\\b`, 'i');
      if (brandPattern.test(subdomain) && !apexDomain.includes(brand.name)) {
        findings.push({
          id: `deceptive_subdomain_${brand.name}`,
          title: `Deceptive Subdomain: Brand Impersonation (${brand.name})`,
          description: `The subdomain contains the brand "${brand.name}", but the actual apex domain is "${apexDomain}". Attackers use this structure to trick users into believing they are visiting an official site.`,
          severity: 'high',
          source: 'heuristic',
          evidence: `Subdomain: ${subdomain} vs Apex: ${apexDomain}`
        });
      }
    }
  }

  // 6. Lookalike Domain / Typosquatting Analysis (Apex Domain)
  for (const brand of TARGETED_BRANDS) {
    for (const variant of brand.variants) {
      if (apexDomain.includes(variant)) {
        findings.push({
          id: `typosquatting_${brand.name}`,
          title: `Lookalike Domain Pattern Target: ${brand.name.toUpperCase()}`,
          description: `The domain "${apexDomain}" contains a known typosquatting pattern "${variant}" simulating the legitimate brand "${brand.name}".`,
          severity: 'high',
          source: 'heuristic',
          evidence: `Detected pattern "${variant}" in apex domain "${apexDomain}"`
        });
      }
    }
  }

  // 7. Internationalized Domain Names (IDN / Punycode)
  if (hostname.includes('xn--')) {
    findings.push({
      id: 'idn_punycode',
      title: 'Internationalized Domain Name (Punycode)',
      description: 'The domain uses Punycode ("xn--"), which indicates non-ASCII internationalized characters. While legitimate for non-Latin languages, homoglyph attacks use similar-looking Unicode characters (Cyrillic, Greek) to impersonate ASCII domains.',
      severity: 'medium',
      source: 'deterministic',
      evidence: hostname
    });
  }

  // 8. Suspicious URL Encoding & Null Bytes
  if (/%00/i.test(rawInput)) {
    findings.push({
      id: 'enc_null_byte',
      title: 'Null Byte Injection Marker (%00)',
      description: 'The URL contains an encoded null byte (%00), which can be used in path traversal or file extension bypass attacks.',
      severity: 'critical',
      source: 'deterministic',
      evidence: '%00 detected in URL'
    });
  } else if (/(%[0-9a-fA-F]{2}){5,}/.test(rawInput)) {
    findings.push({
      id: 'enc_excessive_hex',
      title: 'Heavily Encoded URL String',
      description: 'The URL contains extensive percent-encoding sequences, which may be used to obfuscate sensitive path or script parameters.',
      severity: 'low',
      source: 'heuristic',
      evidence: 'High ratio of percent-encoded hex sequences'
    });
  }

  // 9. Calculate Explainable Risk Score
  // Base score 0. Weighted findings.
  let calculatedScore = 0;
  for (const f of findings) {
    switch (f.severity) {
      case 'critical':
        calculatedScore += 50;
        break;
      case 'high':
        calculatedScore += 30;
        break;
      case 'medium':
        calculatedScore += 15;
        break;
      case 'low':
        calculatedScore += 5;
        break;
      case 'info':
        calculatedScore += 0;
        break;
    }
  }

  // Clamp risk score to 0..100
  const riskScore = Math.min(100, calculatedScore);

  // Determine explicit risk level
  let riskLevel: RiskLevel = 'No obvious risk detected';
  let overallStatus: SecurityAuditResult['overallStatus'] = 'clean';

  if (findings.some(f => f.severity === 'critical')) {
    riskLevel = 'High risk';
    overallStatus = 'malicious';
  } else if (riskScore >= 40) {
    riskLevel = 'High risk';
    overallStatus = 'suspicious';
  } else if (riskScore >= 20) {
    riskLevel = 'Suspicious';
    overallStatus = 'suspicious';
  } else if (riskScore > 0) {
    riskLevel = 'Low risk';
    overallStatus = 'clean';
  }

  // Formulate clear, actionable recommendations
  const recommendedActions: string[] = [];
  if (riskLevel === 'High risk') {
    recommendedActions.push('Do NOT enter credentials, personal data, or payment information on this page.');
    recommendedActions.push('Close the tab or navigate directly to the verified official portal.');
    if (findings.some(f => f.id.startsWith('deceptive_subdomain') || f.id.startsWith('typosquatting'))) {
      recommendedActions.push(`Verify the official domain manually rather than clicking links in communications.`);
    }
  } else if (riskLevel === 'Suspicious') {
    recommendedActions.push('Inspect the apex domain name carefully before proceeding.');
    recommendedActions.push('Avoid submitting sensitive credentials until domain ownership is verified.');
  } else if (riskLevel === 'Low risk') {
    if (findings.some(f => f.id === 'proto_http_unencrypted')) {
      recommendedActions.push('Avoid transmitting passwords or sensitive details across unencrypted HTTP.');
    }
    recommendedActions.push('Standard browsing precautions apply.');
  } else {
    recommendedActions.push('No obvious structural anomalies or lookalike indicators detected.');
    recommendedActions.push('Continue to practice safe browsing habits.');
  }

  return {
    toolId: 'url-analyzer',
    toolName: 'URL Safety Analyzer',
    inputType: 'url',
    inputSummary: safeInputSummary,
    overallStatus,
    riskLevel,
    riskScore,
    confidence: findings.length === 0 ? 90 : 85,
    findings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    timestamp: new Date().toISOString(),
    rawDetails: {
      hostname,
      protocol,
      port: port || (protocol === 'https:' ? '443' : '80'),
      subdomain,
      apexDomain,
      hasExplicitProtocol,
      isIpAddress: isIpv4 || isIpv6
    }
  };
}
