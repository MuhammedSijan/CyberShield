import { httpsCallable } from 'firebase/functions';
import { functions } from '../../firebase/firebase';
import type {
  ExternalVerificationInfo,
  SecurityAuditResult,
} from '../securityEngine/types';
import { mergeExternalVerification, mergeProviderSignals } from '../securityEngine/riskEngine';
import { generateLocalSecurityAdvisory } from '../securityEngine/advisoryEngine';
import { sanitizeUrlForExternalLookup } from '../securityEngine/urlAnalyzer';
import { inspectAndSanitizeUrlForExternal, redactSensitiveMessageContent } from './privacySanitizer';
import { findLocalSecurityGuidance } from './knowledgeBase';
import type { ScanRecord } from '../../firebase/scanService';
import type {
  AiExplanationResult,
  ChatMessage,
  DomainIntelBackendResult,
  NormalizedThreatSignal,
  ProviderStatusSnapshot,
  ShieldAssistantResult,
  VtBackendResult,
} from './aiTypes';

interface ProxyWithVtResponse {
  vtResult: VtBackendResult;
  domainIntel?: DomainIntelBackendResult;
  providerSignals?: NormalizedThreatSignal[];
  aiExplanation: AiExplanationResult;
}

interface ProxyExplanationOnlyResponse {
  aiExplanation: AiExplanationResult;
  providerSignals?: NormalizedThreatSignal[];
}

const CALLABLE_OPTIONS = { timeout: 25_000 };

const PERMANENT_FUNCTION_ERROR_CODES = new Set([
  'functions/unauthenticated',
  'functions/permission-denied',
  'functions/invalid-argument',
  'functions/not-found',
  'functions/failed-precondition',
  'functions/unimplemented',
  'functions/already-exists',
]);

export function isRetryableCallableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = String((err as { code?: unknown }).code || '').toLowerCase();
  if (PERMANENT_FUNCTION_ERROR_CODES.has(code)) {
    return false;
  }
  if (
    code === 'functions/unavailable' ||
    code === 'functions/deadline-exceeded' ||
    code === 'functions/resource-exhausted' ||
    code === 'functions/aborted' ||
    code === 'functions/internal'
  ) {
    return true;
  }
  const msg = String((err as { message?: unknown }).message || '').toLowerCase();
  return msg.includes('network') || msg.includes('timeout') || msg.includes('failed to fetch');
}

export async function callWithBoundedRetry<TReq, TRes>(
  fn: (data: TReq) => Promise<{ data: TRes }>,
  payload: TReq,
  maxRetries = 2,
  baseDelayMs = 500
): Promise<{ data: TRes }> {
  let attempt = 0;
  let delay = baseDelayMs;

  while (true) {
    try {
      return await fn(payload);
    } catch (err) {
      if (!isRetryableCallableError(err) || attempt >= maxRetries) {
        throw err;
      }
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
      delay *= 2;
      attempt += 1;
    }
  }
}

const urlProxy = httpsCallable<
  {
    url: string;
    submitIfNotFound?: boolean;
    localSummary: { riskLevel: string; riskScore: number; findingTitles: string[] };
  },
  ProxyWithVtResponse
>(functions, 'analyzeUrlProxy', CALLABLE_OPTIONS);

const qrProxy = httpsCallable<
  {
    content: string;
    submitIfNotFound?: boolean;
    localSummary: { riskLevel: string; findingTitles: string[] };
  },
  ProxyWithVtResponse
>(functions, 'analyzeQrProxy', CALLABLE_OPTIONS);

const fileProxy = httpsCallable<
  {
    name: string;
    extension: string;
    mimeType: string;
    size: number;
    hash: string;
    localSummary: { riskLevel: string; findingTitles: string[] };
  },
  ProxyWithVtResponse
>(functions, 'analyzeFileProxy', CALLABLE_OPTIONS);

const phishingProxy = httpsCallable<
  {
    text: string;
    extractedUrls?: string[];
    localSummary: { riskLevel: string; riskScore: number; findingTitles: string[] };
  },
  ProxyExplanationOnlyResponse
>(functions, 'analyzePhishingProxy', CALLABLE_OPTIONS);

const unifiedThreatProxy = httpsCallable<
  {
    redactedMessagePreview?: string;
    senderDomain?: string;
    extractedUrls?: string[];
    attachmentHashes?: string[];
    localSummary: { riskLevel: string; riskScore: number; findingTitles: string[] };
  },
  { providerSignals?: NormalizedThreatSignal[]; aiExplanation: AiExplanationResult }
>(functions, 'analyzeUnifiedThreatProxy', CALLABLE_OPTIONS);

const providerStatusProxy = httpsCallable<
  Record<string, never>,
  { providers: ProviderStatusSnapshot[]; timestamp: string }
>(functions, 'getProviderStatusProxy', CALLABLE_OPTIONS);

const passwordProxy = httpsCallable<
  {
    length: number;
    entropyBits: number;
    hasUppercase: boolean;
    hasLowercase: boolean;
    hasNumbers: boolean;
    hasSymbols: boolean;
    riskScore: number;
    riskLevel: string;
    noRepeats: boolean;
    noCommonWords: boolean;
  },
  ProxyExplanationOnlyResponse
>(functions, 'explainPasswordProxy', CALLABLE_OPTIONS);

const advisoryProxy = httpsCallable<
  {
    scans: Array<{
      toolName: string;
      inputSummary: string;
      riskLevel: string;
      riskScore: number;
      timestamp: string;
    }>;
  },
  {
    available: boolean;
    summary: string;
    explanation: string;
    indicators: string[];
    recommendations: string[];
    source: 'gemini' | 'fallback';
    timestamp: string;
  }
>(functions, 'securityAdvisoryProxy', CALLABLE_OPTIONS);

const assistantProxy = httpsCallable<
  {
    question: string;
    chatHistory: ChatMessage[];
    selectedScan?: {
      toolName: string;
      inputSummary: string;
      riskLevel: string;
      riskScore: number;
      findings: Array<{ title: string; severity: string; description: string }>;
      externalVerificationStatus?: string;
      analysisLimitations?: string[];
    } | null;
    scanStats?: {
      totalScans: number;
      highRiskCount: number;
      suspiciousCount: number;
    };
  },
  ShieldAssistantResult
>(functions, 'shieldAssistantProxy', CALLABLE_OPTIONS);

function mapVtToExternalInfo(vt: VtBackendResult): ExternalVerificationInfo {
  return {
    provider: 'VirusTotal',
    status: vt.status,
    summary: vt.summary,
    maliciousCount: vt.maliciousCount,
    suspiciousCount: vt.suspiciousCount,
    harmlessCount: vt.harmlessCount,
    undetectedCount: vt.undetectedCount,
    totalEngines: vt.totalEngines,
    scanDate: vt.scanDate,
    checkedAt: new Date().toISOString(),
  };
}

function buildFallbackExplanation(audit: SecurityAuditResult, note?: string): AiExplanationResult {
  return {
    available: false,
    summary: `${audit.riskLevel} (${audit.riskScore}/100)`,
    explanation:
      audit.findings.length > 0
        ? `${audit.findings.map((f) => f.title).join('; ')}. ${note || 'Rule-based explanation shown because live AI service is unavailable.'}`
        : `No threat signatures matched locally. ${note || 'Rule-based explanation shown because live AI service is unavailable.'}`,
    recommendations: audit.recommendedActions,
    immediateActions:
      audit.riskLevel === 'High risk' || audit.riskLevel === 'Confirmed malicious'
        ? audit.recommendedActions.slice(0, 2)
        : [],
    source: 'fallback',
    timestamp: new Date().toISOString(),
  };
}

export const aiService = {
  /**
   * Runs VirusTotal reputation lookup and AI explanation via Cloud Function,
   * then deterministically merges VT results into the local URL audit.
   */
  enrichUrlAudit: async (
    url: string,
    localAudit: SecurityAuditResult,
    options: { submitIfNotFound?: boolean; domainOnly?: boolean } = {}
  ): Promise<{ audit: SecurityAuditResult; aiExplanation: AiExplanationResult }> => {
    try {
      const inspected = inspectAndSanitizeUrlForExternal(url);
      const targetPayloadUrl =
        options.domainOnly && inspected.domainOnlyUrl
          ? inspected.domainOnlyUrl
          : inspected.sanitizedUrl;

      const response = await callWithBoundedRetry(
        urlProxy,
        {
          url: targetPayloadUrl,
          submitIfNotFound: Boolean(options.submitIfNotFound),
          localSummary: {
            riskLevel: localAudit.riskLevel,
            riskScore: localAudit.riskScore,
            findingTitles: localAudit.findings.map((f) => f.title),
          },
        },
        1
      );
      if (response?.data?.vtResult) {
        const merged = mergeExternalVerification(localAudit, mapVtToExternalInfo(response.data.vtResult));
        if (options.domainOnly && inspected.domainOnlyUrl) {
          merged.externalVerificationStatus = `Host/domain lookup only (${inspected.domainOnlyUrl}; full path/query withheld): ${response.data.vtResult.summary}`;
        }
        if (response.data.domainIntel) {
          merged.rawDetails = {
            ...(merged.rawDetails || {}),
            domainIntel: response.data.domainIntel,
          };
          if (merged.checkCoverage && response.data.domainIntel.status === 'completed') {
            merged.checkCoverage.completed = Array.from(
              new Set([...merged.checkCoverage.completed, 'DNS-over-HTTPS resolution & RDAP lookup'])
            );
          }
        }
        const finalAudit = Array.isArray(response.data.providerSignals) && response.data.providerSignals.length > 0
          ? mergeProviderSignals(merged, response.data.providerSignals)
          : merged;
        return {
          audit: finalAudit,
          aiExplanation: response.data.aiExplanation || buildFallbackExplanation(finalAudit),
        };
      }
    } catch (err) {
      console.warn('URL backend enrichment unavailable:', err);
    }

    const unavailableAudit = mergeExternalVerification(localAudit, {
      provider: 'VirusTotal',
      status: 'unavailable',
      summary: 'External reputation lookup unavailable (service unreachable).',
    });
    return {
      audit: unavailableAudit,
      aiExplanation: buildFallbackExplanation(
        unavailableAudit,
        'External reputation and ShieldAI explanation services are temporarily unavailable; showing local deterministic results.'
      ),
    };
  },

  /**
   * Runs VirusTotal lookup for URL QR payloads and AI explanation via Cloud Function.
   */
  enrichQrAudit: async (
    content: string,
    localAudit: SecurityAuditResult,
    options: { submitIfNotFound?: boolean } = {}
  ): Promise<{ audit: SecurityAuditResult; aiExplanation: AiExplanationResult }> => {
    const isUrl = localAudit.rawDetails?.payloadType === 'url';
    if (!isUrl) {
      return {
        audit: localAudit,
        aiExplanation: buildFallbackExplanation(localAudit, 'Decoded non-URL QR payload locally.'),
      };
    }

    const rawUrl = String(localAudit.rawDetails?.normalizedUrl || content);
    const targetUrl = sanitizeUrlForExternalLookup(rawUrl);
    try {
      const response = await callWithBoundedRetry(qrProxy, {
        content: targetUrl,
        submitIfNotFound: Boolean(options.submitIfNotFound),
        localSummary: {
          riskLevel: localAudit.riskLevel,
          findingTitles: localAudit.findings.map((f) => f.title),
        },
      }, 1);
      if (response?.data?.vtResult) {
        let merged = mergeExternalVerification(localAudit, mapVtToExternalInfo(response.data.vtResult));
        if (response.data.domainIntel) {
          merged.rawDetails = {
            ...(merged.rawDetails || {}),
            domainIntel: response.data.domainIntel,
          };
        }
        if (Array.isArray(response.data.providerSignals) && response.data.providerSignals.length > 0) {
          merged = mergeProviderSignals(merged, response.data.providerSignals);
        }
        return {
          audit: merged,
          aiExplanation: response.data.aiExplanation || buildFallbackExplanation(merged),
        };
      }
    } catch (err) {
      console.warn('QR backend enrichment unavailable:', err);
    }

    const unavailableAudit = mergeExternalVerification(localAudit, {
      provider: 'VirusTotal',
      status: 'unavailable',
      summary: 'External URL reputation lookup unavailable.',
    });
    return {
      audit: unavailableAudit,
      aiExplanation: buildFallbackExplanation(
        unavailableAudit,
        'External reputation lookup is temporarily unavailable; showing local QR & URL analysis.'
      ),
    };
  },

  /**
   * Runs VirusTotal SHA-256 hash lookup (never uploading raw file bytes) and AI explanation.
   */
  enrichFileAudit: async (
    metadata: { name: string; extension: string; mimeType: string; size: number; hash: string },
    localAudit: SecurityAuditResult
  ): Promise<{ audit: SecurityAuditResult; aiExplanation: AiExplanationResult }> => {
    if (!/^[a-fA-F0-9]{64}$/.test(metadata.hash)) {
      const skippedAudit = mergeExternalVerification(localAudit, {
        provider: 'VirusTotal',
        status: 'unavailable',
        summary: 'External SHA-256 hash lookup skipped (valid SHA-256 checksum unavailable).',
      });
      return {
        audit: skippedAudit,
        aiExplanation: buildFallbackExplanation(
          skippedAudit,
          'Valid SHA-256 digest unavailable; only local static checks apply.'
        ),
      };
    }

    try {
      const anonymizedName = metadata.extension
        ? `artifact.${metadata.extension.replace(/[^a-zA-Z0-9_-]/g, '')}`
        : 'artifact.bin';
      const response = await callWithBoundedRetry(fileProxy, {
        ...metadata,
        name: anonymizedName,
        localSummary: {
          riskLevel: localAudit.riskLevel,
          findingTitles: localAudit.findings.map((f) => f.title),
        },
      }, 1);
      if (response?.data?.vtResult) {
        let merged = mergeExternalVerification(localAudit, mapVtToExternalInfo(response.data.vtResult));
        if (Array.isArray(response.data.providerSignals) && response.data.providerSignals.length > 0) {
          merged = mergeProviderSignals(merged, response.data.providerSignals);
        }
        return {
          audit: merged,
          aiExplanation: response.data.aiExplanation || buildFallbackExplanation(merged),
        };
      }
    } catch (err) {
      console.warn('File backend enrichment unavailable:', err);
    }

    const unavailableAudit = mergeExternalVerification(localAudit, {
      provider: 'VirusTotal',
      status: 'unavailable',
      summary: 'External SHA-256 hash reputation lookup unavailable.',
    });
    return {
      audit: unavailableAudit,
      aiExplanation: buildFallbackExplanation(
        unavailableAudit,
        'External hash reputation lookup is temporarily unavailable; showing local static file analysis.'
      ),
    };
  },

  /**
   * Requests contextual AI explanation for phishing analysis without altering deterministic risk score,
   * optionally enriching consented sanitized extracted URLs against external feeds.
   */
  explainPhishingAudit: async (
    text: string,
    localAudit: SecurityAuditResult,
    sanitizedExtractedUrls?: string[]
  ): Promise<AiExplanationResult & { providerSignals?: NormalizedThreatSignal[] }> => {
    try {
      const { redactedText } = redactSensitiveMessageContent(text);
      const response = await callWithBoundedRetry(phishingProxy, {
        text: redactedText.slice(0, 8000),
        ...(sanitizedExtractedUrls?.length ? { extractedUrls: sanitizedExtractedUrls.slice(0, 3) } : {}),
        localSummary: {
          riskLevel: localAudit.riskLevel,
          riskScore: localAudit.riskScore,
          findingTitles: localAudit.findings.map((f) => f.title),
        },
      }, 1);
      if (response?.data?.aiExplanation) {
        return {
          ...response.data.aiExplanation,
          providerSignals: response.data.providerSignals,
        };
      }
    } catch (err) {
      console.warn('Phishing AI explanation unavailable:', err);
    }
    return buildFallbackExplanation(localAudit);
  },

  /**
   * Unified Threat Investigation: correlates redacted message excerpt, sanitized extracted URLs,
   * optional sender domain DNS/RDAP, and optional attachment SHA-256 hashes under explicit consent.
   */
  runUnifiedThreatInvestigation: async (
    input: {
      rawMessageText: string;
      senderDomain?: string;
      extractedUrls?: string[];
      attachmentHashes?: string[];
    },
    localAudit: SecurityAuditResult
  ): Promise<{ audit: SecurityAuditResult; aiExplanation: AiExplanationResult }> => {
    const { redactedText } = redactSensitiveMessageContent(input.rawMessageText || '');
    const sanitizedUrls = (input.extractedUrls || [])
      .map((u) => inspectAndSanitizeUrlForExternal(u).sanitizedUrl)
      .filter((u) => /^https?:\/\//i.test(u))
      .slice(0, 3);
    const validHashes = (input.attachmentHashes || [])
      .filter((h) => /^[a-fA-F0-9]{64}$/.test(h.trim()))
      .slice(0, 2);

    try {
      const response = await callWithBoundedRetry(
        unifiedThreatProxy,
        {
          redactedMessagePreview: redactedText.slice(0, 4000),
          senderDomain: input.senderDomain?.trim().slice(0, 253) || undefined,
          extractedUrls: sanitizedUrls,
          attachmentHashes: validHashes,
          localSummary: {
            riskLevel: localAudit.riskLevel,
            riskScore: localAudit.riskScore,
            findingTitles: localAudit.findings.map((f) => f.title),
          },
        },
        1
      );
      if (response?.data) {
        const merged = mergeProviderSignals(localAudit, response.data.providerSignals || []);
        return {
          audit: merged,
          aiExplanation: response.data.aiExplanation || buildFallbackExplanation(merged),
        };
      }
    } catch (err) {
      console.warn('Unified threat backend enrichment unavailable:', err);
    }

    return {
      audit: localAudit,
      aiExplanation: buildFallbackExplanation(
        localAudit,
        'External multi-provider enrichment is currently unavailable; showing local unified investigation results.'
      ),
    };
  },

  /**
   * Queries authenticated backend registry for non-secret provider availability metadata.
   */
  getProviderStatuses: async (): Promise<ProviderStatusSnapshot[] | null> => {
    try {
      const res = await callWithBoundedRetry(providerStatusProxy, {}, 1);
      return Array.isArray(res?.data?.providers) ? res.data.providers : null;
    } catch (err) {
      console.warn('Provider status lookup unavailable:', err);
      return null;
    }
  },

  /**
   * Requests AI explanation using strictly non-sensitive password metadata (never raw password).
   */
  explainPasswordMetadata: async (localAudit: SecurityAuditResult): Promise<AiExplanationResult> => {
    const raw = (localAudit.rawDetails || {}) as Record<string, unknown>;
    try {
      const response = await callWithBoundedRetry(passwordProxy, {
        length: Number(raw.length || 0),
        entropyBits: Number(raw.entropyBits || 0),
        hasUppercase: Boolean(raw.hasUppercase),
        hasLowercase: Boolean(raw.hasLowercase),
        hasNumbers: Boolean(raw.hasNumbers),
        hasSymbols: Boolean(raw.hasSymbols),
        riskScore: localAudit.riskScore,
        riskLevel: localAudit.riskLevel,
        noRepeats: !raw.hasRepetitivePattern,
        noCommonWords: !raw.isCommonWord,
      }, 1);
      if (response?.data?.aiExplanation) {
        return response.data.aiExplanation;
      }
    } catch (err) {
      console.warn('Password AI explanation unavailable:', err);
    }
    return buildFallbackExplanation(localAudit);
  },

  getSecurityAdvisory: async (scans: ScanRecord[]) => {
    if (scans.length === 0) {
      return generateLocalSecurityAdvisory([]);
    }

    try {
      const response = await callWithBoundedRetry(advisoryProxy, {
        scans: scans.slice(0, 15).map((s) => ({
          toolName: s.toolName,
          inputSummary: s.inputSummary,
          riskLevel: s.riskLevel,
          riskScore: s.riskScore,
          timestamp: s.timestamp,
        })),
      }, 1);
      if (response?.data) {
        return {
          summary: response.data.summary,
          explanation: response.data.explanation,
          strengths: [],
          vulnerabilities: response.data.indicators || [],
          recommendedActions: response.data.recommendations || [],
          source: response.data.source === 'gemini' ? ('ai' as const) : ('local_rule_engine' as const),
          timestamp: response.data.timestamp,
        };
      }
    } catch (err) {
      console.warn('Security advisory backend unavailable; using local rule engine.', err);
    }

    return generateLocalSecurityAdvisory(scans);
  },

  askSecurityAssistant: async (
    question: string,
    chatHistory: ChatMessage[],
    selectedScan: ScanRecord | null,
    scanStats: { totalScans: number; highRiskCount: number; suspiciousCount: number }
  ): Promise<ShieldAssistantResult> => {
    try {
      const response = await callWithBoundedRetry(assistantProxy, {
        question,
        chatHistory,
        selectedScan: selectedScan
          ? {
              toolName: selectedScan.toolName,
              inputSummary: selectedScan.inputSummary,
              riskLevel: selectedScan.riskLevel,
              riskScore: selectedScan.riskScore,
              findings: selectedScan.findings.slice(0, 8).map((f) => ({
                title: f.title,
                severity: f.severity,
                description: f.description,
              })),
              externalVerificationStatus: selectedScan.externalVerificationStatus,
              analysisLimitations: selectedScan.analysisLimitations,
            }
          : null,
        scanStats,
      });
      if (response?.data) {
        return response.data;
      }
    } catch (err) {
      console.warn('ShieldAI service unavailable; using local guidance.', err);
    }

    if (selectedScan) {
      return {
        available: false,
        source: 'fallback',
        answer: `**Local Analysis Summary — ${selectedScan.toolName}**\n\n- **Target:** \`${selectedScan.inputSummary}\`\n- **Risk Assessment:** ${selectedScan.riskLevel} (${selectedScan.riskScore}/100)\n- **External Verification:** ${selectedScan.externalVerificationStatus || 'Local analysis'}\n\n${
          selectedScan.findings.length > 0
            ? `**Key Findings:**\n${selectedScan.findings
                .slice(0, 5)
                .map((f) => `- **[${f.severity.toUpperCase()}] ${f.title}:** ${f.description}`)
                .join('\n')}`
            : 'No risk indicators were flagged during this scan.'
        }\n\nShieldAI is temporarily unavailable. Please try again shortly.\n\nCyberShield's security analysis tools remain operational.`,
        indicators: selectedScan.findings.slice(0, 4).map((f) => f.title),
        recommendations: selectedScan.recommendedActions.slice(0, 3),
        immediateActions: [],
      };
    }

    const localKbMatch = findLocalSecurityGuidance(question);
    if (localKbMatch) {
      return {
        available: false,
        source: 'fallback',
        answer: `${localKbMatch.answer}\n\n---\nShieldAI is temporarily unavailable. Please try again shortly.\n\nCyberShield's security analysis tools remain operational.`,
        indicators: localKbMatch.indicators,
        recommendations: localKbMatch.recommendations,
        immediateActions: [],
      };
    }

    return {
      available: false,
      source: 'fallback',
      answer: `ShieldAI is temporarily unavailable. Please try again shortly.\n\nCyberShield's security analysis tools remain operational. You can inspect URLs, messages, QR codes, files, passwords, and API secrets directly, or open **Security Reports** to review saved evidence.`,
      indicators: ['ShieldAI temporarily unavailable'],
      recommendations: [
        'Try asking ShieldAI again shortly.',
        'Use Security Hub modules directly—all deterministic inspections operate locally without AI.',
      ],
      immediateActions: [],
    };
  },
};
