import type { SecurityAuditResult, SecurityFinding } from '../securityEngine/types';
import type { ScanRecord } from '../../firebase/scanService';
import type { AiExplanationResult, ShieldAssistantResult } from './aiTypes';
import { findLocalSecurityGuidance } from './knowledgeBase';

export interface AiFailureClassification {
  category:
    | 'not-deployed'
    | 'network'
    | 'unauthenticated'
    | 'rate-limited'
    | 'invalid-request'
    | 'unavailable';
  userNotice: string;
}

export function classifyAiFailureReason(err: unknown): AiFailureClassification {
  const code = String((err as { code?: unknown })?.code || '').toLowerCase();
  const msg = String((err as { message?: unknown })?.message || '').toLowerCase();

  if (code === 'functions/not-found' || code === 'functions/unimplemented' || msg.includes('404')) {
    return {
      category: 'not-deployed',
      userNotice:
        'Live AI cloud endpoints are not deployed on this Firebase project; displaying Local Security Guidance.',
    };
  }
  if (code === 'functions/unauthenticated' || code === 'functions/permission-denied') {
    return {
      category: 'unauthenticated',
      userNotice: 'Authentication or App Check verification is required for live AI responses.',
    };
  }
  if (code === 'functions/resource-exhausted' || msg.includes('429') || msg.includes('quota')) {
    return {
      category: 'rate-limited',
      userNotice: 'AI request quota or rate limit was reached; displaying Local Security Guidance instead.',
    };
  }
  if (code === 'functions/invalid-argument') {
    return {
      category: 'invalid-request',
      userNotice: 'The request payload could not be processed by ShieldAI.',
    };
  }
  if (
    code === 'functions/unavailable' ||
    code === 'functions/deadline-exceeded' ||
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('timeout')
  ) {
    return {
      category: 'network',
      userNotice: 'Unable to reach live AI services due to network or timeout constraints.',
    };
  }

  return {
    category: 'unavailable',
    userNotice: 'ShieldAI is temporarily unavailable; displaying deterministic Local Security Guidance.',
  };
}

function summarizeTopFindings(findings: SecurityFinding[], limit = 4): string[] {
  return findings
    .slice(0, limit)
    .map((f) => `[${String(f.severity || 'info').toUpperCase()}] ${f.title}: ${f.description}`);
}

function buildUrlExplanation(audit: SecurityAuditResult, note?: string): string {
  const parts: string[] = [
    `Local Security Guidance (URL Safety Analyzer): Evaluated \`${audit.inputSummary}\` as **${audit.riskLevel} (${audit.riskScore}/100)** using hostname anatomy, public-suffix, homoglyph/IDN, redirect-query, and transport rules.`,
  ];

  if (audit.findings.length > 0) {
    parts.push(
      `Detected structural signals (${audit.findings.slice(0, 4).map((f) => f.title).join(', ')}) explain why caution is warranted—misleading subdomains, Punycode spoofing, direct IPv4 hosts, embedded \`@\` credentials, or open redirects can disguise destination ownership.`
    );
  } else {
    parts.push(
      'No structural phishing traits (deceptive subdomains, raw IPs, Punycode lookalikes, or redirect traps) matched locally. Absence of local triggers does not verify destination content safety without external reputation consensus.'
    );
  }

  if (audit.externalVerificationStatus) {
    parts.push(`External status: ${audit.externalVerificationStatus}.`);
  }
  if (note) {
    parts.push(note);
  }
  return parts.join(' ');
}

function buildPhishingExplanation(audit: SecurityAuditResult, note?: string): string {
  const parts: string[] = [
    `Local Security Guidance (Phishing & Scam Detector): Evaluated message text as **${audit.riskLevel} (${audit.riskScore}/100)** without transmitting private PII externally.`,
  ];
  if (audit.findings.length > 0) {
    parts.push(
      `Detected triggers (${audit.findings.slice(0, 4).map((f) => f.title).join(', ')}) highlight coercive urgency, credential/OTP harvesting, brand impersonation, financial pressure, or risky embedded URLs—classic social-engineering levers.`
    );
  } else {
    parts.push(
      'No common coercion, urgency, or impersonation patterns matched locally. Always verify unexpected requests through an independent official app or known bookmark.'
    );
  }
  if (note) parts.push(note);
  return parts.join(' ');
}

function buildQrExplanation(audit: SecurityAuditResult, note?: string): string {
  const payloadType = String(audit.rawDetails?.payloadType || 'payload').toUpperCase();
  const parts: string[] = [
    `Local Security Guidance (QR Code Safety Checker): Decoded **${payloadType}** payload offline in browser memory without launching any link or payment intent (${audit.riskLevel}, ${audit.riskScore}/100).`,
  ];
  if (payloadType === 'UPI') {
    parts.push(
      'Remember: UPI PINs authorize outgoing debits only—never scan a QR code or enter a PIN to receive money or cashback.'
    );
  } else if (payloadType === 'WIFI') {
    parts.push(
      'Inspect SSID and encryption settings carefully before connecting to unfamiliar wireless networks.'
    );
  } else if (audit.findings.length > 0) {
    parts.push(
      `Flagged indicators (${audit.findings.slice(0, 4).map((f) => f.title).join(', ')}) point to potential redirect or lookalike risks.`
    );
  } else {
    parts.push(
      'Inspect the decoded destination domain carefully and prefer typing trusted websites manually.'
    );
  }
  if (note) parts.push(note);
  return parts.join(' ');
}

function buildFileExplanation(audit: SecurityAuditResult, note?: string): string {
  const format = String(audit.rawDetails?.detectedFormat || audit.rawDetails?.actualType || 'unknown format');
  const ext = String(audit.rawDetails?.declaredExtension || 'unknown');
  const parts: string[] = [
    `Local Security Guidance (File Safety Analyzer): Computed browser SHA-256 checksum and inspected magic bytes locally (declared \`.${ext}\`, detected ${format}; verdict **${audit.riskLevel} ${audit.riskScore}/100**). Raw file bytes never left your browser.`,
  ];
  if (audit.findings.length > 0) {
    parts.push(
      `Detected structural risks (${audit.findings.slice(0, 4).map((f) => f.title).join(', ')}) such as executable headers, extension mismatches, or active PDF objects warrant quarantine until scanned cleanly.`
    );
  } else {
    parts.push(
      'No binary signature mismatch or dangerous header pattern matched locally; however, an undetected file or missing hash report NEVER guarantees a file is malware-free.'
    );
  }
  if (note) parts.push(note);
  return parts.join(' ');
}

function buildPasswordExplanation(audit: SecurityAuditResult, note?: string): string {
  const label = audit.displayClassification || audit.passwordMetrics?.strengthLabel || audit.riskLevel;
  const length = audit.passwordMetrics?.length ?? Number(audit.rawDetails?.length || 0);
  const entropy = audit.passwordMetrics?.entropyBits ?? Number(audit.rawDetails?.entropyBits || 0);
  const parts: string[] = [
    `Local Security Guidance (Password Health Checker): Strength classified locally as **${label}** (${length} characters, ~${entropy} bits guessability estimate; raw characters and prefixes remain strictly in browser memory).`,
  ];
  if (audit.findings.length > 0) {
    parts.push(
      `Guessability factors (${audit.findings.slice(0, 3).map((f) => f.title).join(', ')}) reduce resistance against offline GPU cracking rules; longer unrelated passphrases (16+ chars), unique per-site storage in a password manager, and MFA provide strong protection.`
    );
  } else {
    parts.push(
      'Strong length/entropy observed locally; pair with a password manager and MFA, and avoid reusing passwords across services.'
    );
  }
  if (note) parts.push(note);
  return parts.join(' ');
}

function buildPasswordGeneratorGuidance(note?: string): string {
  return [
    'Local Security Guidance (Secure Password Generator): Random candidates are generated exclusively in browser RAM using `crypto.getRandomValues()` with rejection sampling to eliminate modulo bias.',
    'Store generated credentials inside a trusted password manager rather than reusing them across sites, and pair critical accounts with phishing-resistant MFA.',
    note,
  ]
    .filter(Boolean)
    .join(' ');
}

function buildSecretExplanation(audit: SecurityAuditResult, note?: string): string {
  const classification = audit.displayClassification || audit.riskLevel;
  const publicCount = audit.secretMetrics?.publicConfigCount ?? Number(audit.rawDetails?.publicConfigCount || 0);
  const totalCount = audit.secretMetrics?.totalMatches ?? audit.findings.length;
  const privateCount = Math.max(0, totalCount - publicCount);

  const parts: string[] = [
    `Local Security Guidance (API Key & Secret Detector): Assessed snippet locally as **${classification}** (${totalCount} total masked items: ${privateCount} potentially sensitive, ${publicCount} public client config). Raw credentials never leave browser memory and are never probed externally (validity remains unverified).`,
  ];

  if (privateCount > 0) {
    parts.push(
      'Treat matched private keys, tokens, or database URIs as exposed: revoke/rotate them at the issuing provider, move them into server Secret Manager / ignored `.env` files, and audit Git commit history if previously committed.'
    );
  } else if (publicCount > 0) {
    parts.push(
      'Only public client SDK identifiers (such as Firebase browser Web API keys or reCAPTCHA site keys) were detected. Keep HTTP referrer/API restrictions, Firestore Security Rules, and App Check enforced cleanly.'
    );
  } else {
    parts.push('No sensitive credential signatures or high-entropy secret assignments matched locally.');
  }
  if (note) parts.push(note);
  return parts.join(' ');
}

export function buildModuleFallbackExplanation(
  audit: SecurityAuditResult,
  note?: string
): AiExplanationResult {
  const label = audit.displayClassification || audit.riskLevel;
  let explanation: string;

  switch (audit.toolId) {
    case 'url-analyzer':
      explanation = buildUrlExplanation(audit, note);
      break;
    case 'phishing-detector':
      explanation = buildPhishingExplanation(audit, note);
      break;
    case 'qr-scanner':
      explanation = buildQrExplanation(audit, note);
      break;
    case 'file-analyzer':
      explanation = buildFileExplanation(audit, note);
      break;
    case 'password-checker':
      explanation = buildPasswordExplanation(audit, note);
      break;
    case 'password-generator':
      explanation = buildPasswordGeneratorGuidance(note);
      break;
    case 'secret-detector':
      explanation = buildSecretExplanation(audit, note);
      break;
    default:
      explanation =
        audit.findings.length > 0
          ? `Local Security Guidance: ${audit.findings.map((f) => f.title).join('; ')}. ${note || ''}`.trim()
          : `Local Security Guidance: No local threat signatures matched. ${note || ''}`.trim();
  }

  return {
    available: false,
    summary: `Local Security Guidance — ${label} (${audit.riskScore}/100)`,
    explanation,
    recommendations:
      audit.recommendedActions.length > 0
        ? audit.recommendedActions
        : ['Follow the module precautions above and verify independently via official channels.'],
    immediateActions:
      audit.riskLevel === 'High risk' || audit.riskLevel === 'Confirmed malicious'
        ? audit.recommendedActions.slice(0, 2)
        : [],
    source: 'fallback',
    timestamp: new Date().toISOString(),
  };
}

function buildScanFallbackContextAnswer(scan: ScanRecord): string {
  const findingsList =
    scan.findings.length > 0
      ? `**Key Detected Indicators:**\n${summarizeTopFindings(scan.findings, 5)
          .map((line) => `- ${line}`)
          .join('\n')}`
      : 'No risk indicators were flagged during this inspection.';

  const limitationsList =
    scan.analysisLimitations && scan.analysisLimitations.length > 0
      ? `\n\n**Scope & Limitations:**\n${scan.analysisLimitations.slice(0, 2).map((l) => `- ${l}`).join('\n')}`
      : '';

  const toolAdviceMap: Record<string, string> = {
    'url-analyzer':
      '**Why This Matters:** Lookalike apex domains, Punycode homoglyphs, direct IPs, and redirect parameters can route logins to attacker-controlled servers.',
    'phishing-detector':
      '**Why This Matters:** Coercive deadlines, OTP/UPI requests, and domain mismatches aim to bypass careful verification.',
    'qr-scanner':
      '**Why This Matters:** QR payloads obscure final destinations or debit-authorizing UPI links until decoded locally.',
    'file-analyzer':
      '**Why This Matters:** File extensions can be spoofed while magic-byte signatures, executable headers, or active PDF objects reveal true execution capability. Absence of a hash match never proves a file is malware-free.',
    'password-checker':
      '**Why This Matters:** Guessable dictionary words, keyboard walks, and reused credentials fall quickly to offline GPU cracking.',
    'secret-detector':
      '**Why This Matters:** Private backend credentials in code or `.env` snapshots require provider rotation, whereas public client SDK config relies on security rules and API restrictions. Pattern matching does not verify key validity.',
  };

  const whyItMatters = toolAdviceMap[scan.toolId] || '';

  return `**Local Security Guidance — ${scan.toolName}**

- **Target:** \`${scan.inputSummary}\`
- **Risk Assessment:** ${scan.riskLevel} (${scan.riskScore}/100)
- **External Verification:** ${scan.externalVerificationStatus || 'Local deterministic analysis'}

${findingsList}${whyIttersLine(whyItMatters)}${limitationsList}

---
ShieldAI is temporarily unavailable. Please try again shortly.

CyberShield's security analysis tools remain operational.`;
}

function whyIttersLine(text: string): string {
  return text ? `\n\n${text}` : '';
}

export function buildLocalAssistantResponse(
  question: string,
  selectedScan: ScanRecord | null,
  scanStats: { totalScans: number; highRiskCount: number; suspiciousCount: number },
  failure?: AiFailureClassification
): ShieldAssistantResult {
  if (selectedScan) {
    return {
      available: false,
      source: 'fallback',
      answer: buildScanFallbackContextAnswer(selectedScan),
      indicators: selectedScan.findings.slice(0, 4).map((f) => f.title),
      recommendations:
        selectedScan.recommendedActions.length > 0
          ? selectedScan.recommendedActions.slice(0, 4)
          : ['Review the evidence items above and follow standard verification precautions.'],
      immediateActions:
        selectedScan.riskLevel === 'High risk' || selectedScan.riskLevel === 'Confirmed malicious'
          ? selectedScan.recommendedActions.slice(0, 2)
          : [],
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

  if (/\breport|\bhistory|\btelemetry|\bsummary|\boverview/i.test(question)) {
    return {
      available: false,
      source: 'fallback',
      answer: `**Local Security Guidance — Recorded Workspace Telemetry**

- **Total Recorded Scans:** ${scanStats.totalScans}
- **High-Risk / Malicious Findings:** ${scanStats.highRiskCount}
- **Suspicious Findings:** ${scanStats.suspiciousCount}

Attach any saved report from **Security Reports** to inspect its structural indicators locally, or review flagged URLs, messages, QR codes, files, and masked secrets directly in their modules.

---
ShieldAI is temporarily unavailable. Please try again shortly.

CyberShield's security analysis tools remain operational.`,
      indicators: [
        `${scanStats.totalScans} recorded scans`,
        `${scanStats.highRiskCount} high-risk / malicious`,
      ],
      recommendations: [
        'Inspect flagged items inside Security Reports or attach a scan report here for local evidence guidance.',
        'Re-verify suspicious domains, senders, and executable attachments via trusted independent channels.',
      ],
      immediateActions: [],
    };
  }

  const statusNote = failure?.userNotice ? ` (${failure.userNotice})` : '';
  const questionPreview = question.trim().replace(/\s+/g, ' ').slice(0, 90);
  const quotedTopic = questionPreview ? ` regarding \`${questionPreview}\`` : '';
  return {
    available: false,
    source: 'fallback',
    answer: `**Local Security Guidance — Offline Assistant Mode**

ShieldAI is temporarily unavailable. Please try again shortly.${statusNote}

For a live conversational answer${quotedTopic}, retry once Cloud Functions are deployed or the local Functions Emulator is running.

Meanwhile, CyberShield's security analysis tools remain operational. You can ask offline about **phishing links, HTTPS misconceptions, PDF active objects, IDN Punycode, NIST passwords, MFA/2FA, ransomware containment, SPF/DKIM/DMARC, QR/UPI scams, public Wi-Fi, or secret/Firebase exposure**, or attach a completed scan from **Security Reports** to inspect its deterministic findings.`,
    indicators: [
      'ShieldAI unavailable — operating on Local Security Guidance',
      'Local detectors remain active in browser memory',
    ],
    recommendations: [
      'Retry this question once live Cloud Functions are deployed or reachable.',
      'Ask about a supported security topic above or attach a saved scan from Security Reports.',
    ],
    immediateActions: [],
  };
}
