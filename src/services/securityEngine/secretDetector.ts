import type { FindingSeverity, SecurityAuditResult, SecurityFinding } from './types';
import { assessRisk } from './riskEngine';

interface SecretPatternRule {
  id: string;
  name: string;
  regex: RegExp;
  severity: FindingSeverity;
  remediation: string;
  isPrivateKey?: boolean;
}

const SECRET_PATTERNS: SecretPatternRule[] = [
  {
    id: 'secret_private_key',
    name: 'Private Cryptographic Key Block',
    regex: /-----BEGIN\s+(?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/g,
    severity: 'critical',
    remediation: 'Immediately revoke and regenerate this private key pair; never commit private keys to source code or config repositories.',
    isPrivateKey: true,
  },
  {
    id: 'secret_aws_access_key',
    name: 'AWS Access Key ID',
    regex: /\b((?:AKIA|ASIA|AROA|AIDA)[0-9A-Z]{16})\b/g,
    severity: 'critical',
    remediation: 'Deactivate and rotate the IAM access key in AWS Console immediately and audit CloudTrail logs for unauthorized usage.',
  },
  {
    id: 'secret_google_api_key',
    name: 'Google / Firebase API Key',
    regex: /\b(AIza[0-9A-Za-z\-_]{35})\b/g,
    severity: 'high',
    remediation: 'Restrict API key referrers/APIs or rotate the key in Google Cloud Console; move private AI/server keys to backend secrets.',
  },
  {
    id: 'secret_openai_key',
    name: 'OpenAI API Key',
    regex: /\b(sk-(?:proj-)?[A-Za-z0-9_-]{20,})\b/g,
    severity: 'critical',
    remediation: 'Revoke this OpenAI API key in your OpenAI dashboard immediately and generate a new server-only key.',
  },
  {
    id: 'secret_github_token',
    name: 'GitHub Personal / OAuth Token',
    regex: /\b((?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{22,})\b/g,
    severity: 'critical',
    remediation: 'Revoke the GitHub token in GitHub Developer Settings immediately and review repository audit logs.',
  },
  {
    id: 'secret_stripe_key',
    name: 'Stripe Secret / Restricted Key',
    regex: /\b((?:sk|rk)_(?:live|test)_[0-9a-zA-Z]{16,})\b/g,
    severity: 'critical',
    remediation: 'Roll the Stripe key immediately in the Stripe Dashboard and verify recent charges/webhooks.',
  },
  {
    id: 'secret_slack_token',
    name: 'Slack API / Bot Token',
    regex: /\b(xox[baprs]-[0-9]{8,}-[0-9A-Za-z-]{10,})\b/g,
    severity: 'high',
    remediation: 'Revoke the Slack app token in Slack App Management and reinstall with rotated credentials.',
  },
  {
    id: 'secret_db_connection_uri',
    name: 'Database Connection URI with Credentials',
    regex: /\b((?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|redis|amqp):\/\/[^:\s"']+:[^@\s"']+@[^\s"']+)/gi,
    severity: 'critical',
    remediation: 'Rotate the database user password immediately and store connection strings in secret managers or backend environment variables.',
  },
  {
    id: 'secret_bearer_token',
    name: 'Hardcoded Bearer / Authorization Token',
    regex: /Authorization\s*[:=]\s*["']?Bearer\s+([A-Za-z0-9\-._~+/]+=*)/gi,
    severity: 'high',
    remediation: 'Remove hardcoded authorization tokens from code and inject them dynamically at runtime from secure storage.',
  },
  {
    id: 'secret_jwt_token',
    name: 'Exposed JSON Web Token (JWT)',
    regex: /\b(eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})\b/g,
    severity: 'medium',
    remediation: 'Invalidate active user sessions if this JWT contains sensitive claims or long-lived refresh privileges.',
  },
  {
    id: 'secret_generic_assignment',
    name: 'Generic Secret / Credential Assignment',
    regex: /\b([A-Z0-9_]*(?:API_KEY|SECRET_KEY|ACCESS_TOKEN|AUTH_TOKEN|PRIVATE_KEY|CLIENT_SECRET|DB_PASSWORD|PASSWORD|SECRET)[A-Z0-9_]*)\s*[:=]\s*["']([^"'\r\n]{6,})["']/gi,
    severity: 'high',
    remediation: 'Replace hardcoded credential literals with environment variable references and rotate any exposed values.',
  },
];

const PLACEHOLDER_VALUE_PATTERNS = [
  /^your[_-]/i,
  /^example/i,
  /^replace[_-]/i,
  /^changeme$/i,
  /^placeholder/i,
  /^dummy/i,
  /^test[_-]?key$/i,
  /^\*+$/,
  /^x+$/i,
  /^<.+>$/,
];

function maskSecretValue(raw: string, isPrivateKey = false): string {
  if (isPrivateKey) {
    return '[PRIVATE KEY HEADER REDACTED]';
  }
  const trimmed = raw.trim();
  if (trimmed.length <= 8) {
    return `${trimmed.slice(0, 2)}****`;
  }
  if (trimmed.length <= 14) {
    return `${trimmed.slice(0, 3)}****${trimmed.slice(-2)}`;
  }
  return `${trimmed.slice(0, 4)}****...****${trimmed.slice(-4)}`;
}

function getLineAndColumn(text: string, index: number): { line: number; column: number } {
  const before = text.slice(0, index);
  const lines = before.split(/\r\n|\r|\n/);
  const line = lines.length;
  const column = (lines[lines.length - 1]?.length ?? 0) + 1;
  return { line, column };
}

/**
 * Local API Key & Secret Detector.
 * Strictly masks all matched secrets and never includes raw secret values in returned findings or summaries.
 */
export function analyzeSecretsInText(rawText: string): SecurityAuditResult {
  const findings: SecurityFinding[] = [];
  const limitations: string[] = [
    'Pattern-based credential scanning runs 100% locally in browser memory.',
    'Raw detected secrets are immediately masked and are NEVER sent to AI services or saved in Firestore history.',
    'Custom proprietary token formats without recognizable prefixes or assignment keys may not be matched.',
  ];

  const text = rawText;
  if (!text.trim()) {
    return {
      toolId: 'secret-detector',
      toolName: 'API Key & Secret Detector',
      inputType: 'secret',
      inputSummary: 'Empty snippet',
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      riskScore: 0,
      confidence: 100,
      findings: [
        {
          id: 'err_empty_snippet',
          title: 'Empty Code or Configuration Input',
          description: 'Paste code, .env content, or JSON/YAML configuration text to scan for exposed credentials.',
          severity: 'info',
          source: 'deterministic',
        },
      ],
      recommendedActions: ['Paste configuration text or source code to scan for hardcoded secrets.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Not applicable (local-only secret scanner)',
      timestamp: new Date().toISOString(),
      errorReason: 'Empty input text',
    };
  }

  const lineCount = text.split(/\r\n|\r|\n/).length;
  const seenLocations = new Set<string>();

  for (const rule of SECRET_PATTERNS) {
    rule.regex.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = rule.regex.exec(text)) !== null) {
      const fullMatch = match[0];
      const capturedSecret = match[2] ?? match[1] ?? fullMatch;

      // Skip obvious documentation placeholders in generic assignment checks
      if (
        rule.id === 'secret_generic_assignment' &&
        PLACEHOLDER_VALUE_PATTERNS.some((p) => p.test(capturedSecret.trim()))
      ) {
        continue;
      }

      const { line, column } = getLineAndColumn(text, match.index);
      const locKey = `${line}:${column}`;
      if (seenLocations.has(locKey)) {
        continue;
      }
      seenLocations.add(locKey);

      const masked =
        rule.id === 'secret_generic_assignment'
          ? `${match[1]}=${maskSecretValue(capturedSecret)}`
          : maskSecretValue(capturedSecret, rule.isPrivateKey);

      findings.push({
        id: `${rule.id}_${line}_${column}`,
        title: rule.name,
        description: `Potential ${rule.name.toLowerCase()} detected at Line ${line}, Column ${column}. Exposed credentials in client bundles, logs, or repositories can lead to unauthorized account or infrastructure access.`,
        severity: rule.severity,
        source: 'deterministic',
        location: `Line ${line}, Col ${column}`,
        evidence: `Masked match: ${masked}`,
        remediation: rule.remediation,
      });

      if (findings.length >= 25) break;
    }
    if (findings.length >= 25) break;
  }

  const assessed = assessRisk({
    findings,
    externalVerification: {
      provider: 'None',
      status: 'not-applicable',
      summary: 'Secrets are inspected strictly locally; never transmitted externally.',
    },
  });

  const recommendedActions: string[] = [];
  if (findings.length > 0) {
    recommendedActions.push('Immediately revoke and rotate all exposed API keys, tokens, or credentials listed above.');
    recommendedActions.push('Move secrets into backend environment variables or a dedicated secret manager (never commit .env files or expose server secrets in VITE_* variables).');
    recommendedActions.push('Audit git history and access logs to verify whether the exposed credentials were previously committed or accessed.');
  } else {
    recommendedActions.push('No recognized API keys, private key blocks, or credential assignments were detected.');
    recommendedActions.push('Continue keeping private keys out of client-side code and version control.');
  }

  return {
    toolId: 'secret-detector',
    toolName: 'API Key & Secret Detector',
    inputType: 'secret',
    inputSummary: `Code/Config snippet (${lineCount} ${lineCount === 1 ? 'line' : 'lines'}, ${text.length} chars, ${findings.length} masked match${findings.length === 1 ? '' : 'es'})`,
    overallStatus: assessed.overallStatus,
    riskLevel: assessed.riskLevel,
    riskScore: assessed.riskScore,
    confidence: assessed.confidence,
    findings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    externalVerificationStatus: 'Local-only scan (raw secrets never transmitted or stored).',
    timestamp: new Date().toISOString(),
    rawDetails: {
      lineCount,
      charCount: text.length,
      detectedCount: findings.length,
      scoreBreakdown: assessed.scoreBreakdown,
    },
  };
}
