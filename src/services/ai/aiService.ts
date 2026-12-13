import { httpsCallable } from 'firebase/functions';
import { functions } from '../../firebase/firebase';
import type {
  ExternalVerificationInfo,
  SecurityAuditResult,
} from '../securityEngine/types';
import { mergeExternalVerification } from '../securityEngine/riskEngine';
import { generateLocalSecurityAdvisory } from '../securityEngine/advisoryEngine';
import type { ScanRecord } from '../../firebase/scanService';
import type {
  AiExplanationResult,
  ChatMessage,
  ShieldAssistantResult,
  VtBackendResult,
} from './aiTypes';

interface ProxyWithVtResponse {
  vtResult: VtBackendResult;
  aiExplanation: AiExplanationResult;
}

interface ProxyExplanationOnlyResponse {
  aiExplanation: AiExplanationResult;
}

const urlProxy = httpsCallable<
  { url: string; localSummary: { riskLevel: string; riskScore: number; findingTitles: string[] } },
  ProxyWithVtResponse
>(functions, 'analyzeUrlProxy');

const qrProxy = httpsCallable<
  { content: string; localSummary: { riskLevel: string; findingTitles: string[] } },
  ProxyWithVtResponse
>(functions, 'analyzeQrProxy');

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
>(functions, 'analyzeFileProxy');

const phishingProxy = httpsCallable<
  { text: string; localSummary: { riskLevel: string; riskScore: number; findingTitles: string[] } },
  ProxyExplanationOnlyResponse
>(functions, 'analyzePhishingProxy');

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
>(functions, 'explainPasswordProxy');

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
>(functions, 'securityAdvisoryProxy');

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
>(functions, 'shieldAssistantProxy');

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
   * Runs VirusTotal reputation lookup and Gemini explanation via Cloud Function,
   * then deterministically merges VT results into the local URL audit.
   */
  enrichUrlAudit: async (
    url: string,
    localAudit: SecurityAuditResult
  ): Promise<{ audit: SecurityAuditResult; aiExplanation: AiExplanationResult }> => {
    try {
      const response = await urlProxy({
        url,
        localSummary: {
          riskLevel: localAudit.riskLevel,
          riskScore: localAudit.riskScore,
          findingTitles: localAudit.findings.map((f) => f.title),
        },
      });
      if (response?.data?.vtResult) {
        const merged = mergeExternalVerification(localAudit, mapVtToExternalInfo(response.data.vtResult));
        return {
          audit: merged,
          aiExplanation: response.data.aiExplanation || buildFallbackExplanation(merged),
        };
      }
    } catch (err) {
      console.warn('URL backend enrichment unavailable:', err);
    }

    const unavailableAudit = mergeExternalVerification(localAudit, {
      provider: 'VirusTotal',
      status: 'unavailable',
      summary: 'VirusTotal lookup unavailable (backend function unreachable or not deployed).',
    });
    return {
      audit: unavailableAudit,
      aiExplanation: buildFallbackExplanation(
        unavailableAudit,
        'External VirusTotal & Gemini services were unreachable; showing local deterministic results.'
      ),
    };
  },

  /**
   * Runs VirusTotal lookup for URL QR payloads and Gemini explanation via Cloud Function.
   */
  enrichQrAudit: async (
    content: string,
    localAudit: SecurityAuditResult
  ): Promise<{ audit: SecurityAuditResult; aiExplanation: AiExplanationResult }> => {
    const isUrl = localAudit.rawDetails?.payloadType === 'url';
    if (!isUrl) {
      return {
        audit: localAudit,
        aiExplanation: buildFallbackExplanation(localAudit, 'Decoded non-URL QR payload locally.'),
      };
    }

    const targetUrl = String(localAudit.rawDetails?.normalizedUrl || content);
    try {
      const response = await qrProxy({
        content: targetUrl,
        localSummary: {
          riskLevel: localAudit.riskLevel,
          findingTitles: localAudit.findings.map((f) => f.title),
        },
      });
      if (response?.data?.vtResult) {
        const merged = mergeExternalVerification(localAudit, mapVtToExternalInfo(response.data.vtResult));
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
      summary: 'VirusTotal URL check unavailable (backend unreachable).',
    });
    return {
      audit: unavailableAudit,
      aiExplanation: buildFallbackExplanation(
        unavailableAudit,
        'External VirusTotal lookup was unreachable; showing local QR & URL analysis.'
      ),
    };
  },

  /**
   * Runs VirusTotal SHA-256 hash lookup (never uploading raw file bytes) and Gemini explanation.
   */
  enrichFileAudit: async (
    metadata: { name: string; extension: string; mimeType: string; size: number; hash: string },
    localAudit: SecurityAuditResult
  ): Promise<{ audit: SecurityAuditResult; aiExplanation: AiExplanationResult }> => {
    try {
      const response = await fileProxy({
        ...metadata,
        localSummary: {
          riskLevel: localAudit.riskLevel,
          findingTitles: localAudit.findings.map((f) => f.title),
        },
      });
      if (response?.data?.vtResult) {
        const merged = mergeExternalVerification(localAudit, mapVtToExternalInfo(response.data.vtResult));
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
      summary: 'VirusTotal SHA-256 hash lookup unavailable (backend unreachable).',
    });
    return {
      audit: unavailableAudit,
      aiExplanation: buildFallbackExplanation(
        unavailableAudit,
        'External hash reputation lookup was unreachable; showing local static file analysis.'
      ),
    };
  },

  /**
   * Requests contextual Gemini explanation for phishing analysis without altering deterministic risk score.
   */
  explainPhishingAudit: async (
    text: string,
    localAudit: SecurityAuditResult
  ): Promise<AiExplanationResult> => {
    try {
      const response = await phishingProxy({
        text: text.slice(0, 8000),
        localSummary: {
          riskLevel: localAudit.riskLevel,
          riskScore: localAudit.riskScore,
          findingTitles: localAudit.findings.map((f) => f.title),
        },
      });
      if (response?.data?.aiExplanation) {
        return response.data.aiExplanation;
      }
    } catch (err) {
      console.warn('Phishing AI explanation unavailable:', err);
    }
    return buildFallbackExplanation(localAudit);
  },

  /**
   * Requests Gemini explanation using strictly non-sensitive password metadata (never raw password).
   */
  explainPasswordMetadata: async (localAudit: SecurityAuditResult): Promise<AiExplanationResult> => {
    const raw = (localAudit.rawDetails || {}) as Record<string, unknown>;
    try {
      const response = await passwordProxy({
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
      });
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
      const response = await advisoryProxy({
        scans: scans.slice(0, 15).map((s) => ({
          toolName: s.toolName,
          inputSummary: s.inputSummary,
          riskLevel: s.riskLevel,
          riskScore: s.riskScore,
          timestamp: s.timestamp,
        })),
      });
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
      const response = await assistantProxy({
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
      console.warn('ShieldAI assistant backend unavailable; using local fallback.', err);
    }

    if (selectedScan) {
      return {
        available: false,
        source: 'fallback',
        answer: `**Local Deterministic Analysis Summary — ${selectedScan.toolName}**\n\n- **Target:** \`${selectedScan.inputSummary}\`\n- **Risk Assessment:** ${selectedScan.riskLevel} (${selectedScan.riskScore}/100)\n- **External Verification:** ${selectedScan.externalVerificationStatus || 'Local analysis'}\n\n${
          selectedScan.findings.length > 0
            ? `**Key Findings:**\n${selectedScan.findings
                .slice(0, 5)
                .map((f) => `- **[${f.severity.toUpperCase()}] ${f.title}:** ${f.description}`)
                .join('\n')}`
            : 'No risk indicators were flagged during this scan.'
        }\n\n*(Live Gemini AI is currently unreachable; displaying verified deterministic findings.)*`,
        indicators: selectedScan.findings.slice(0, 4).map((f) => f.title),
        recommendations: selectedScan.recommendedActions.slice(0, 3),
        immediateActions: [],
      };
    }

    return {
      available: false,
      source: 'fallback',
      answer: `Live Gemini AI is currently unreachable from this environment (ensure Firebase Cloud Functions are deployed or running via the local emulator with \`GEMINI_API_KEY\` configured).\n\nAll deterministic CyberShield security tools continue operating normally offline/locally. Select any scan from **Security Reports** to inspect its deterministic findings and evidence.`,
      indicators: ['Gemini backend unavailable'],
      recommendations: [
        'Run URL, phishing, QR, file, password, or secret checks directly in the Security Hub.',
        'Check Security Reports to inspect evidence and limitations for completed scans.',
      ],
      immediateActions: [],
    };
  },
};
