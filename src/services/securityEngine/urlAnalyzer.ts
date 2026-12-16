import { parse as parseTld } from 'tldts';
import type { SecurityAuditResult, SecurityFinding } from './types';
import { assessRisk } from './riskEngine';
import { runSecurityRules } from './core/ruleRunner';
import { inspectAndSanitizeUrlForExternal } from '../ai/privacySanitizer';
import {
  URL_RULES_VERSION,
  URL_SECURITY_RULES,
  type UrlInspectionContext,
} from './rules/url/urlRules';

function isPrivateOrReservedIpAddress(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, '').toLowerCase();

  if (clean === '127.0.0.1' || clean === '0.0.0.0' || clean === '::1' || clean === 'localhost') {
    return true;
  }
  if (/^10\./.test(clean) || /^127\./.test(clean) || /^192\.168\./.test(clean) || /^169\.254\./.test(clean)) {
    return true;
  }
  if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(clean)) {
    return true;
  }
  if (clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80:')) {
    return true;
  }
  return false;
}

/**
 * Strips embedded credentials and redacts sensitive query tokens before
 * passing a URL to external reputation proxies.
 */
export function sanitizeUrlForExternalLookup(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    u.username = '';
    u.password = '';
    const sensitive = ['password', 'passwd', 'pwd', 'secret', 'token', 'access_token', 'api_key', 'apikey', 'otp', 'pin'];
    for (const key of sensitive) {
      if (u.searchParams.has(key)) {
        u.searchParams.set(key, 'REDACTED');
      }
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Evidence-based local URL Safety Analyzer powered by Mozilla Public Suffix List (tldts)
 * and modular versioned rule execution.
 */
export function analyzeUrlSafety(rawInput: string): SecurityAuditResult {
  const limitations: string[] = [
    'Local structural, Public Suffix List, homoglyph, and heuristic analysis runs in browser memory sandbox without opening the target.',
    'HTTPS encryption only protects transport in transit and is NOT proof that a site is safe or trustworthy.',
    'Live HTTP redirect chains cannot be probed safely from browser CORS without SSRF-protected server inspection.',
  ];

  const trimmed = rawInput.trim();

  if (!trimmed) {
    return {
      toolId: 'url-analyzer',
      toolName: 'URL Safety Analyzer',
      inputType: 'url',
      assessmentKind: 'threat',
      inputSummary: 'Empty input',
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      displayClassification: 'Analysis failed',
      riskScore: 0,
      confidence: 0,
      ruleEngineVersion: URL_RULES_VERSION,
      checkCoverage: { completed: [], unavailable: [], notApplicable: ['VirusTotal lookup'] },
      findings: [
        {
          id: 'err_empty',
          ruleId: 'url.validation.empty',
          ruleVersion: URL_RULES_VERSION,
          category: 'url',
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
        const schemeFindings: SecurityFinding[] = [
          {
            id: 'proto_dangerous_scheme',
            ruleId: 'url.protocol.dangerous_scheme',
            ruleVersion: URL_RULES_VERSION,
            category: 'url',
            title: 'Executable or Local URI Scheme Detected',
            description: 'The input uses a potentially dangerous URI scheme (javascript:, data:, vbscript:, or file:) capable of executing code or reading local paths.',
            severity: 'critical',
            source: 'deterministic',
            evidence: trimmed.split(':')[0],
          },
        ];
        const assessed = assessRisk({
          findings: schemeFindings,
          completedChecks: ['URI scheme validation'],
          notApplicableChecks: ['External domain/reputation lookup'],
        });
        return {
          toolId: 'url-analyzer',
          toolName: 'URL Safety Analyzer',
          inputType: 'url',
          assessmentKind: 'threat',
          inputSummary: trimmed.length > 70 ? `${trimmed.substring(0, 67)}...` : trimmed,
          overallStatus: assessed.overallStatus,
          riskLevel: assessed.riskLevel,
          displayClassification: assessed.displayClassification,
          riskScore: assessed.riskScore,
          confidence: assessed.confidence,
          ruleEngineVersion: URL_RULES_VERSION,
          checkCoverage: assessed.checkCoverage,
          findings: schemeFindings,
          recommendedActions: ['Do not open or paste this URI into a browser address bar.'],
          analysisLimitations: limitations,
          externalVerificationPerformed: false,
          externalVerificationStatus: 'Not applicable for non-HTTP URI scheme',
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
      assessmentKind: 'threat',
      inputSummary: trimmed.length > 60 ? `${trimmed.substring(0, 60)}...` : trimmed,
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      displayClassification: 'Analysis failed',
      riskScore: 0,
      confidence: 0,
      ruleEngineVersion: URL_RULES_VERSION,
      checkCoverage: { completed: ['RFC 3986 URL parser'], unavailable: [], notApplicable: ['VirusTotal lookup'] },
      findings: [
        {
          id: 'url_syntax_invalid',
          ruleId: 'url.validation.syntax',
          ruleVersion: URL_RULES_VERSION,
          category: 'url',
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

  const isIpv4 = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(hostname);
  const isIpv6 = /^\[?[a-fA-F0-9:]+\]?$/.test(hostname) && hostname.includes(':');
  const isPrivateOrLoopbackIp = isPrivateOrReservedIpAddress(hostname);

  const pslInfo = parseTld(hostname);
  const apexDomain = pslInfo.domain || hostname;
  const subdomain = pslInfo.subdomain || '';
  const publicSuffix = pslInfo.publicSuffix || '';

  let safeInputSummary = trimmed;
  if (username || password) {
    safeInputSummary = `${protocol}//[REDACTED_AUTH]@${hostname}${port ? `:${port}` : ''}${pathname}${search}`;
  }
  if (safeInputSummary.length > 75) {
    safeInputSummary = `${safeInputSummary.substring(0, 72)}...`;
  }

  const ctx: UrlInspectionContext = {
    rawInput: trimmed,
    normalizedUrl: parsedUrl.toString(),
    protocol,
    hasExplicitProtocol,
    hostname,
    port,
    username,
    password,
    pathname,
    search,
    searchParams: parsedUrl.searchParams,
    subdomain,
    apexDomain,
    publicSuffix,
    isIcann: Boolean(pslInfo.isIcann),
    isIpv4,
    isIpv6,
    isPrivateOrLoopbackIp,
  };

  const ruleRun = runSecurityRules(URL_SECURITY_RULES, ctx);

  // Preserve rule finding IDs cleanly while avoiding stacking low keywords over high findings
  const filteredFindings = ruleRun.findings.filter((f) => {
    if (f.ruleId === 'url.path.action_keywords') {
      const hasStronger = ruleRun.findings.some(
        (other) => other.severity === 'high' || other.severity === 'critical'
      );
      return !hasStronger;
    }
    return true;
  });

  const assessed = assessRisk({
    findings: filteredFindings,
    completedChecks: [
      'RFC 3986 structural parsing',
      'Public Suffix List (tldts) domain boundaries',
      `Local URL rules (${ruleRun.executedRuleCount} checks)`,
    ],
    externalVerification: {
      provider: 'VirusTotal',
      status: 'not-applicable',
      summary: 'Local static URL inspection complete (external reputation check pending or not requested).',
    },
  });

  const recommendedActions: string[] = [];
  if (assessed.riskLevel === 'High risk' || assessed.riskLevel === 'Confirmed malicious') {
    recommendedActions.push('Do NOT enter credentials, personal data, or payment information on this URL.');
    recommendedActions.push('Navigate to the intended service manually via a trusted bookmark or search.');
    if (filteredFindings.some((f) => f.ruleId?.includes('impersonation'))) {
      recommendedActions.push(`Compare registered apex domain "${apexDomain}" against the official organization domain.`);
    }
  } else if (assessed.riskLevel === 'Suspicious') {
    recommendedActions.push(`Verify that "${apexDomain}" is the official domain before authenticating or submitting data.`);
    recommendedActions.push('Inspect any redirect parameters or URL shorteners before following.');
  } else if (assessed.riskLevel === 'Low risk') {
    if (filteredFindings.some((f) => f.ruleId === 'url.protocol.http_unencrypted')) {
      recommendedActions.push('Avoid submitting sensitive information over unencrypted HTTP.');
    }
    recommendedActions.push('Confirm domain legitimacy independently; HTTPS alone does not guarantee safety.');
  } else {
    recommendedActions.push('No obvious structural anomalies detected locally.');
    recommendedActions.push('Verify the registered apex domain and combine local checks with external reputation telemetry.');
  }

  return {
    toolId: 'url-analyzer',
    toolName: 'URL Safety Analyzer',
    inputType: 'url',
    assessmentKind: 'threat',
    inputSummary: safeInputSummary,
    overallStatus: assessed.overallStatus,
    riskLevel: assessed.riskLevel,
    displayClassification: assessed.displayClassification,
    riskScore: assessed.riskScore,
    confidence: assessed.confidence,
    ruleEngineVersion: URL_RULES_VERSION,
    checkCoverage: assessed.checkCoverage,
    findings: filteredFindings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    externalVerificationStatus: 'Local analysis completed; external reputation lookup pending or unavailable.',
    timestamp: new Date().toISOString(),
    rawDetails: {
      normalizedUrl: sanitizeUrlForExternalLookup(parsedUrl.toString()),
      hostname,
      protocol,
      port: port || (protocol === 'https:' ? '443' : '80'),
      subdomain,
      apexDomain,
      publicSuffix,
      isIcann: ctx.isIcann,
      hasExplicitProtocol,
      isIpAddress: isIpv4 || isIpv6,
      isPrivateOrLoopbackIp,
      executedRuleCount: ruleRun.executedRuleCount,
      scoreBreakdown: assessed.scoreBreakdown,
    },
  };
}
