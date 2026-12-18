import type { FindingSeverity, SecurityFinding } from '../../types';

export interface SecretRuleMatch {
  ruleId: string;
  ruleVersion: string;
  name: string;
  severity: FindingSeverity;
  weight: number;
  matchConfidence: 'high' | 'medium' | 'low';
  credentialContext: SecurityFinding['credentialContext'];
  remediation: string;
  line: number;
  column: number;
  maskedEvidence: string;
  normalizedValueHashKey: string;
  variableName?: string;
  isDuplicateValue?: boolean;
  description: string;
}

interface ProviderPatternRule {
  id: string;
  version: string;
  name: string;
  regex: RegExp;
  severity: FindingSeverity;
  weight: number;
  confidence: 'high' | 'medium' | 'low';
  context: SecurityFinding['credentialContext'];
  remediation: string;
  isPrivateKey?: boolean;
}

export const SECRET_RULES_VERSION = '2.1.0';

const PROVIDER_PATTERNS: ProviderPatternRule[] = [
  {
    id: 'secret.private_key_block',
    version: '2.1.0',
    name: 'Private Cryptographic Key Block',
    regex: /-----BEGIN\s+(?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/g,
    severity: 'critical',
    weight: 75,
    confidence: 'high',
    context: 'private-credential',
    remediation:
      'Revoke and regenerate this asymmetric key pair immediately; never commit private key material to source repositories.',
    isPrivateKey: true,
  },
  {
    id: 'secret.aws_secret_access_key',
    version: '2.1.0',
    name: 'AWS Secret Access Key Assignment',
    regex: /\b([A-Za-z0-9_]*AWS_SECRET(?:_ACCESS)?_KEY)\b\s*[:=]\s*["']?([A-Za-z0-9/+=]{35,44})["']?/gi,
    severity: 'critical',
    weight: 75,
    confidence: 'high',
    context: 'private-credential',
    remediation:
      'Deactivate and rotate the IAM secret access key immediately in AWS IAM and inspect CloudTrail activity.',
  },
  {
    id: 'secret.aws_access_key_id',
    version: '2.1.0',
    name: 'AWS Access Key Identifier',
    regex: /\b((?:AKIA|ASIA|AROA|AIDA)[0-9A-Z]{16})\b/g,
    severity: 'medium',
    weight: 28,
    confidence: 'high',
    context: 'private-credential',
    remediation:
      'Verify whether the paired AWS Secret Access Key was exposed; rotate this IAM key identifier in AWS Console if active.',
  },
  {
    id: 'secret.openai_key',
    version: '2.1.0',
    name: 'OpenAI API Key',
    regex: /\b(sk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,})\b/g,
    severity: 'critical',
    weight: 75,
    confidence: 'high',
    context: 'private-credential',
    remediation:
      'Revoke this OpenAI secret key immediately in your OpenAI dashboard and move server credentials to backend secret storage.',
  },
  {
    id: 'secret.anthropic_key',
    version: '2.1.0',
    name: 'Anthropic API Key',
    regex: /\b(sk-ant-(?:api\d{2}-)?[A-Za-z0-9_-]{20,})\b/g,
    severity: 'critical',
    weight: 75,
    confidence: 'high',
    context: 'private-credential',
    remediation:
      'Revoke this Anthropic API key in Anthropic Console immediately and issue a new backend-only credential.',
  },
  {
    id: 'secret.github_token',
    version: '2.1.0',
    name: 'GitHub Personal / Fine-Grained Token',
    regex: /\b((?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{22,})\b/g,
    severity: 'critical',
    weight: 75,
    confidence: 'high',
    context: 'private-credential',
    remediation:
      'Revoke this GitHub token under Developer Settings immediately and review repository access audit logs.',
  },
  {
    id: 'secret.gitlab_token',
    version: '2.1.0',
    name: 'GitLab Personal Access Token',
    regex: /\b(glpat-[A-Za-z0-9\-_]{20,})\b/g,
    severity: 'critical',
    weight: 75,
    confidence: 'high',
    context: 'private-credential',
    remediation: 'Revoke the GitLab personal access token immediately in GitLab Preferences.',
  },
  {
    id: 'secret.stripe_key',
    version: '2.1.0',
    name: 'Stripe Secret / Restricted Key',
    regex: /\b((?:sk|rk)_(?:live|test)_[0-9a-zA-Z]{16,})\b/g,
    severity: 'critical',
    weight: 72,
    confidence: 'high',
    context: 'private-credential',
    remediation:
      'Roll this Stripe key in Stripe Dashboard immediately and audit recent charges and webhook events.',
  },
  {
    id: 'secret.slack_token',
    version: '2.1.0',
    name: 'Slack Bot / App Token',
    regex: /\b(xox[baprs]-[0-9]{8,}-[0-9A-Za-z-]{10,})\b/g,
    severity: 'high',
    weight: 42,
    confidence: 'high',
    context: 'private-credential',
    remediation: 'Revoke this Slack token in Slack App Management and reinstall with rotated credentials.',
  },
  {
    id: 'secret.sendgrid_key',
    version: '2.1.0',
    name: 'SendGrid API Key',
    regex: /\b(SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,})\b/g,
    severity: 'high',
    weight: 45,
    confidence: 'high',
    context: 'private-credential',
    remediation: 'Delete and regenerate this SendGrid API key immediately.',
  },
  {
    id: 'secret.huggingface_token',
    version: '2.1.0',
    name: 'Hugging Face Access Token',
    regex: /\b(hf_[A-Za-z0-9]{20,})\b/g,
    severity: 'high',
    weight: 40,
    confidence: 'high',
    context: 'private-credential',
    remediation: 'Revoke the Hugging Face token in account access settings and generate a scoped replacement.',
  },
  {
    id: 'secret.npm_token',
    version: '2.1.0',
    name: 'npm Automation / Access Token',
    regex: /\b(npm_[A-Za-z0-9]{30,})\b/g,
    severity: 'critical',
    weight: 70,
    confidence: 'high',
    context: 'private-credential',
    remediation: 'Revoke the npm token via `npm token revoke` to prevent unauthorized package publishing.',
  },
  {
    id: 'secret.google_oauth_secret',
    version: '2.1.0',
    name: 'Google OAuth Client Secret',
    regex: /\b(GOCSPX-[A-Za-z0-9\-_]{20,})\b/g,
    severity: 'high',
    weight: 45,
    confidence: 'high',
    context: 'private-credential',
    remediation: 'Reset this OAuth 2.0 Client Secret in Google Cloud Console Credentials.',
  },
  {
    id: 'secret.google_api_key',
    version: '2.1.0',
    name: 'Google / Firebase API Key',
    regex: /\b(AIza[0-9A-Za-z\-_]{35})\b/g,
    severity: 'high',
    weight: 38,
    confidence: 'high',
    context: 'private-credential',
    remediation:
      'For server keys, move immediately to backend secret storage and rotate. For public Firebase web keys, verify HTTP referrer & API restrictions plus Firestore security rules.',
  },
  {
    id: 'secret.db_connection_uri',
    version: '2.1.0',
    name: 'Database Connection URI with Embedded Credentials',
    regex: /\b((?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|mariadb|redis|rediss|amqp):\/\/[^:\s"']+:[^@\s"']+@[^\s"']+)/gi,
    severity: 'critical',
    weight: 75,
    confidence: 'high',
    context: 'private-credential',
    remediation:
      'Rotate the database password immediately and move database URIs into runtime secret managers or unversioned backend environment variables.',
  },
  {
    id: 'secret.bearer_header',
    version: '2.1.0',
    name: 'Hardcoded Authorization / Bearer Token',
    regex: /Authorization\s*[:=]\s*["']?Bearer\s+([A-Za-z0-9\-._~+/=]{12,})["']?/gi,
    severity: 'high',
    weight: 38,
    confidence: 'high',
    context: 'private-credential',
    remediation: 'Remove hardcoded Authorization tokens from code and inject short-lived tokens dynamically at runtime.',
  },
  {
    id: 'secret.jwt_token',
    version: '2.1.0',
    name: 'Exposed JSON Web Token (JWT)',
    regex: /\b(eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})\b/g,
    severity: 'medium',
    weight: 22,
    confidence: 'high',
    context: 'private-credential',
    remediation: 'Invalidate active sessions or revoke signing privileges if this JWT carries privileged or long-lived claims.',
  },
];

// Matches quoted OR unquoted credential assignments across .env, YAML, JSON, and JS/TS.
const GENERIC_ASSIGNMENT_REGEX =
  /(?:^|[\s,{])(?:export\s+|const\s+|let\s+|var\s+)?["']?([A-Za-z_][A-Za-z0-9_.-]*(?:API_?KEY|SECRET_?KEY|ACCESS_?KEY|SECRET_?ACCESS_?KEY|ACCESS_?TOKEN|AUTH_?TOKEN|REFRESH_?TOKEN|PRIVATE_?KEY|CLIENT_?SECRET|WEBHOOK_?SECRET|SIGNING_?SECRET|JWT_?SECRET|DB_?PASS(?:WORD)?|PASSWORD|PASSWD|SECRET|CREDENTIAL|TOKEN|CONNECTION_?STRING))["']?\s*[:=]\s*(?:"([^"\r\n]{6,})"|'([^'\r\n]{6,})'|([^"'`\s,#;{}[\]]{6,}))/gim;

// Detects high-entropy string assignments regardless of naming, e.g. MY_VAR=...
const GENERIC_KEY_VALUE_LINE_REGEX =
  /^\s*(?:export\s+)?["']?([A-Za-z_][A-Za-z0-9_.-]{2,64})["']?\s*[:=]\s*(?:"([^"\r\n]{20,})"|'([^'\r\n]{20,})'|([^"'`\s,#;{}[\]]{20,}))/gm;

const PLACEHOLDER_VALUE_PATTERNS = [
  /^your[_-]/i,
  /^my[_-]?(api[_-]?)?(key|secret|token)$/i,
  /^example/i,
  /^replace[_-]?me$/i,
  /^replace[_-]/i,
  /^changeme$/i,
  /^change[_-]?this/i,
  /^placeholder/i,
  /^dummy/i,
  /^sample/i,
  /^fake/i,
  /^test[_-]?(key|secret|token|password)?$/i,
  /^\*+$/,
  /^x+$/i,
  /^0+$/,
  /^<[^>]+>$/,
  /^\$\{[^}]+\}$/,
  /^process\.env\./i,
  /^import\.meta\.env\./i,
  /^(?:true|false|null|undefined|localhost|production|development)$/i,
];

const PUBLIC_CLIENT_CONFIG_VAR_PATTERNS = [
  /^(?:VITE_|NEXT_PUBLIC_|REACT_APP_|PUBLIC_)?FIREBASE_(?:API_KEY|AUTH_DOMAIN|PROJECT_ID|STORAGE_BUCKET|MESSAGING_SENDER_ID|APP_ID|MEASUREMENT_ID|DATABASE_URL)$/i,
  /^(?:VITE_|NEXT_PUBLIC_|REACT_APP_|PUBLIC_)?RECAPTCHA_SITE_KEY$/i,
  /^(?:VITE_|NEXT_PUBLIC_|REACT_APP_|PUBLIC_)?CAPTCHA_SITE_KEY$/i,
  /^(?:VITE|NEXT_PUBLIC|REACT_APP|PUBLIC)_FIREBASE_/i,
  /^apiKey$/i,
];

const PRIVATE_OVERRIDE_KEYWORDS = /admin|service[_-]?account|private|secret|gemini|openai|anthropic|virustotal|webhook|signing|password|passwd/i;

export function maskSecretValue(raw: string, isPrivateKey = false): string {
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

export function calculateShannonEntropy(value: string): number {
  if (!value) return 0;
  const counts = new Map<string, number>();
  for (const ch of value) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  let entropy = 0;
  for (const count of counts.values()) {
    const p = count / value.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

export function isPlaceholderOrBenignValue(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 6) return true;
  if (PLACEHOLDER_VALUE_PATTERNS.some((p) => p.test(trimmed))) return true;
  // Standard UUIDs (often project IDs or public client resource IDs, not secrets)
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return true;
  }
  // File paths or plain URLs without embedded credentials
  if (/^(?:https?:\/\/[^\s:@]+(?::\d+)?(?:\/[^\s]*)?|\/[\w./-]+)$/i.test(trimmed)) {
    return true;
  }
  return false;
}

function getLineAndColumn(text: string, index: number): { line: number; column: number; lineText: string } {
  const before = text.slice(0, index);
  const lines = before.split(/\r\n|\r|\n/);
  const line = lines.length;
  const column = (lines[lines.length - 1]?.length ?? 0) + 1;
  const allLines = text.split(/\r\n|\r|\n/);
  const lineText = allLines[line - 1] || '';
  return { line, column, lineText };
}

function fingerprintSecretValue(raw: string): string {
  // Deterministic lightweight non-reversible in-memory correlation key for duplicate count suppression
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${raw.length}:${(hash >>> 0).toString(16)}`;
}

function isPublicClientVariableName(variableName?: string): boolean {
  if (!variableName) return false;
  if (PRIVATE_OVERRIDE_KEYWORDS.test(variableName)) return false;
  return PUBLIC_CLIENT_CONFIG_VAR_PATTERNS.some((p) => p.test(variableName));
}

function isFirebasePublicConfigContext(lineText: string, fullText: string, variableName?: string): boolean {
  if (isPublicClientVariableName(variableName)) {
    return true;
  }
  const hasFirebaseConfigKeys =
    /(?:authDomain|projectId|storageBucket|messagingSenderId|appId)\s*["']?\s*:/i.test(fullText) &&
    /["']?apiKey["']?\s*:/i.test(lineText);
  return hasFirebaseConfigKeys;
}

export function runSecretDetectionRules(text: string): SecretRuleMatch[] {
  const matches: SecretRuleMatch[] = [];
  const seenOffsets = new Set<string>();
  const seenFingerprints = new Map<string, number>();

  const registerMatch = (entry: Omit<SecretRuleMatch, 'isDuplicateValue'>) => {
    const locKey = `${entry.line}:${entry.column}`;
    if (seenOffsets.has(locKey)) return;
    seenOffsets.add(locKey);

    const prevCount = seenFingerprints.get(entry.normalizedValueHashKey) ?? 0;
    seenFingerprints.set(entry.normalizedValueHashKey, prevCount + 1);

    matches.push({
      ...entry,
      isDuplicateValue: prevCount > 0,
    });
  };

  // 1. Provider-specific high-confidence signatures
  for (const rule of PROVIDER_PATTERNS) {
    rule.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.regex.exec(text)) !== null) {
      const captured = m[2] ?? m[1] ?? m[0];
      const varName = m[2] ? m[1] : undefined;
      if (!rule.isPrivateKey && isPlaceholderOrBenignValue(captured)) continue;

      const { line, column, lineText } = getLineAndColumn(text, m.index);

      // Context-aware nuance for AIza... keys
      if (rule.id === 'secret.google_api_key') {
        const assignmentMatch = lineText.match(/["']?([A-Za-z0-9_]+)["']?\s*[:=]\s*["']?AIza/);
        const inferredVar = varName || assignmentMatch?.[1];
        if (isFirebasePublicConfigContext(lineText, text, inferredVar)) {
          registerMatch({
            ruleId: 'secret.firebase_public_web_key',
            ruleVersion: rule.version,
            name: 'Public Firebase Web API Key Configuration',
            severity: 'low',
            weight: 8,
            matchConfidence: 'high',
            credentialContext: 'public-client-config',
            remediation:
              'Firebase Web API keys identify client projects publicly. Restrict allowed HTTP referrers/APIs in Google Cloud Console and enforce Firestore Security Rules.',
            line,
            column,
            maskedEvidence: `${inferredVar ? `${inferredVar}=` : ''}${maskSecretValue(captured)}`,
            normalizedValueHashKey: fingerprintSecretValue(captured),
            variableName: inferredVar,
            description: `Public Firebase browser configuration key detected at Line ${line}, Column ${column}. Unlike private backend API keys, Firebase web keys are designed for client apps when protected by Firestore rules and API key restrictions.`,
          });
          continue;
        }
      }

      registerMatch({
        ruleId: rule.id,
        ruleVersion: rule.version,
        name: rule.name,
        severity: rule.severity,
        weight: rule.weight,
        matchConfidence: rule.confidence,
        credentialContext: rule.context,
        remediation: rule.remediation,
        line,
        column,
        maskedEvidence: varName
          ? `${varName}=${maskSecretValue(captured, rule.isPrivateKey)}`
          : maskSecretValue(captured, rule.isPrivateKey),
        normalizedValueHashKey: fingerprintSecretValue(captured),
        variableName: varName,
        description: `Pattern matching ${rule.name.toLowerCase()} detected at Line ${line}, Column ${column}. Validity is not verified without authorized provider inspection.`,
      });

      if (matches.length >= 40) break;
    }
  }

  // 2. Quoted AND unquoted generic credential assignments
  GENERIC_ASSIGNMENT_REGEX.lastIndex = 0;
  let gm: RegExpExecArray | null;
  while ((gm = GENERIC_ASSIGNMENT_REGEX.exec(text)) !== null) {
    const varName = gm[1];
    const value = gm[2] ?? gm[3] ?? gm[4] ?? '';
    if (!value || isPlaceholderOrBenignValue(value)) continue;

    // Skip lines already captured by a specific provider pattern
    const offset = gm.index + gm[0].indexOf(varName);
    const { line, column } = getLineAndColumn(text, offset);
    if (matches.some((existing) => existing.line === line)) continue;

    // Distinguish explicit non-secret public Firebase config variable names
    if (isFirebasePublicConfigContext('', text, varName)) {
      registerMatch({
        ruleId: 'secret.public_client_var',
        ruleVersion: SECRET_RULES_VERSION,
        name: 'Client SDK Configuration Key',
        severity: 'low',
        weight: 6,
        matchConfidence: 'medium',
        credentialContext: 'public-client-config',
        remediation: 'Confirm this variable does not hold a privileged backend key; restrict API referrers as needed.',
        line,
        column,
        maskedEvidence: `${varName}=${maskSecretValue(value)}`,
        normalizedValueHashKey: fingerprintSecretValue(value),
        variableName: varName,
        description: `Client configuration assignment "${varName}" at Line ${line}, Column ${column}.`,
      });
      continue;
    }

    const lowerVar = varName.toLowerCase();
    const isHighRiskName =
      lowerVar.includes('private') ||
      lowerVar.includes('secret') ||
      lowerVar.includes('password') ||
      lowerVar.includes('passwd') ||
      lowerVar.includes('connection_string');

    registerMatch({
      ruleId: 'secret.generic_credential_assignment',
      ruleVersion: SECRET_RULES_VERSION,
      name: 'Credential / Secret Variable Assignment',
      severity: isHighRiskName ? 'high' : 'medium',
      weight: isHighRiskName ? 38 : 22,
      matchConfidence: 'medium',
      credentialContext: 'generic-assignment',
      remediation:
        'Move credential values out of source/config files into runtime secret managers or unversioned server environment files, and rotate exposed credentials.',
      line,
      column,
      maskedEvidence: `${varName}=${maskSecretValue(value)}`,
      normalizedValueHashKey: fingerprintSecretValue(value),
      variableName: varName,
      description: `Credential-named assignment "${varName}" detected at Line ${line}, Column ${column} (unquoted and quoted formats supported).`,
    });

    if (matches.length >= 40) break;
  }

  // 3. Contextual High-Entropy Value Check on unrecognized variable assignments
  GENERIC_KEY_VALUE_LINE_REGEX.lastIndex = 0;
  let em: RegExpExecArray | null;
  while ((em = GENERIC_KEY_VALUE_LINE_REGEX.exec(text)) !== null) {
    const varName = em[1];
    const value = em[2] ?? em[3] ?? em[4] ?? '';
    if (!value || isPlaceholderOrBenignValue(value)) continue;

    const { line, column } = getLineAndColumn(text, em.index + em[0].indexOf(varName));
    if (matches.some((existing) => existing.line === line)) continue;

    // Ignore benign non-credential configuration keys (hashes verified intentionally, domains, public Firebase/reCAPTCHA site keys)
    if (
      isPublicClientVariableName(varName) ||
      /^(?:VITE_FIREBASE_|NEXT_PUBLIC_|PUBLIC_|FIREBASE_APP_ID|FIREBASE_PROJECT_ID|FIREBASE_AUTH_DOMAIN|FIREBASE_STORAGE_BUCKET|FIREBASE_MESSAGING_SENDER_ID|FIREBASE_MEASUREMENT_ID|RECAPTCHA_SITE_KEY|SHA256|CHECKSUM|HASH|APP_ID|MESSAGING_SENDER|STORAGE_BUCKET|AUTH_DOMAIN|PROJECT_ID|DESCRIPTION|TITLE|URL|ENDPOINT)/i.test(
        varName
      )
    ) {
      continue;
    }

    const entropy = calculateShannonEntropy(value);
    const hasMixedClasses = /[A-Z]/.test(value) && /[a-z]/.test(value) && /[0-9]/.test(value);
    if ((entropy >= 4.2 && hasMixedClasses) || entropy >= 4.6) {
      registerMatch({
        ruleId: 'secret.high_entropy_assignment',
        ruleVersion: SECRET_RULES_VERSION,
        name: 'High-Entropy Secret-Like Value',
        severity: 'medium',
        weight: 20,
        matchConfidence: 'low',
        credentialContext: 'high-entropy-literal',
        remediation:
          'Verify whether this high-entropy value is an API credential, webhook secret, or cryptographic key; if sensitive, remove from source and rotate.',
        line,
        column,
        maskedEvidence: `${varName}=${maskSecretValue(value)} (H=${entropy.toFixed(2)} bits/char)`,
        normalizedValueHashKey: fingerprintSecretValue(value),
        variableName: varName,
        description: `High-entropy string (${entropy.toFixed(2)} bits/char) assigned to "${varName}" at Line ${line}, Column ${column}. Review manually to confirm if sensitive.`,
      });
    }

    if (matches.length >= 40) break;
  }

  // 4. Correlate standalone AWS Access Key IDs with paired AWS Secret Access Keys
  const awsKeyIds = matches.filter((m) => m.ruleId === 'secret.aws_access_key_id');
  const awsSecrets = matches.filter((m) => m.ruleId === 'secret.aws_secret_access_key');
  if (awsKeyIds.length > 0 && awsSecrets.length > 0) {
    for (const idMatch of awsKeyIds) {
      idMatch.ruleId = 'secret.aws_credential_pair';
      idMatch.name = 'AWS IAM Access Key Pair Detected';
      idMatch.severity = 'critical';
      idMatch.weight = 75;
      idMatch.credentialContext = 'credential-pair';
      idMatch.description = `AWS Access Key ID at Line ${idMatch.line} is accompanied by an AWS Secret Access Key in the same snippet, forming an active-format credential pair.`;
    }
  }

  return matches;
}
