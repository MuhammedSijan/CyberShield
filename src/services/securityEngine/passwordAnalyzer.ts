import type { SecurityAuditResult, SecurityFinding, RiskLevel } from './types';

// Top common weak passwords and predictable patterns
const COMMON_WEAK_PASSWORDS = new Set([
  'password', 'password1', '123456', '12345678', '123456789', '12345', 'qwerty',
  'abc123', 'admin', 'welcome', 'letmein', 'monkey', 'football', 'iloveyou',
  'master', 'sunshine', 'princess', 'solo', 'starwars', 'login', 'security',
  'cybershield', 'sijan', 'secret', 'pass123', 'changeme', 'trustno1'
]);

// Sequential keyboard and alphanumeric sequences
const SEQUENTIAL_PATTERNS = [
  '1234567890',
  '0987654321',
  'abcdefghijklmnopqrstuvwxyz',
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm'
];

// Checks if a string contains at least 3 contiguous sequential characters (e.g. 123, abc)
function hasSequentialPattern(pwd: string): boolean {
  const lower = pwd.toLowerCase();
  for (const seq of SEQUENTIAL_PATTERNS) {
    for (let i = 0; i <= seq.length - 3; i++) {
      const sub = seq.substring(i, i + 3);
      if (lower.includes(sub)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Checks if a string contains repeating characters (e.g. "aaaa" or "1111")
 */
function hasRepetitivePattern(pwd: string): boolean {
  return /(.)\1{2,}/.test(pwd);
}

/**
 * Calculates Shannon-style Information Entropy in bits
 * E = L * log2(R)
 */
function calculateEntropy(pwd: string): { entropyBits: number; poolSize: number } {
  let poolSize = 0;
  if (/[a-z]/.test(pwd)) poolSize += 26;
  if (/[A-Z]/.test(pwd)) poolSize += 26;
  if (/[0-9]/.test(pwd)) poolSize += 10;
  if (/[^A-Za-z0-9]/.test(pwd)) poolSize += 33;

  if (poolSize === 0 || pwd.length === 0) {
    return { entropyBits: 0, poolSize: 0 };
  }

  const entropyBits = Math.round(pwd.length * (Math.log(poolSize) / Math.LN2));
  return { entropyBits, poolSize };
}

/**
 * Estimates offline crack time based on entropy and hash iteration speeds
 */
function estimateCrackTime(entropyBits: number, length: number): string {
  if (length === 0) return 'Instant';
  if (entropyBits < 28) return 'Under a second (Instant)';
  if (entropyBits < 36) return 'Few seconds';
  if (entropyBits < 45) return 'Several minutes to a few hours';
  if (entropyBits < 55) return 'Several days to a few weeks';
  if (entropyBits < 65) return 'Several months to a few years';
  if (entropyBits < 80) return 'Centuries';
  return 'Millennia (400,000+ Years)';
}

/**
 * Standardized Password Health Analyzer (100% Client-Side)
 */
export function analyzePasswordHealth(rawPassword: string): SecurityAuditResult {
  const findings: SecurityFinding[] = [];
  const limitations: string[] = [
    'Strength calculations evaluate mathematical entropy and dictionary heuristics locally.',
    'A high-entropy password is not a guarantee that it has never appeared in a third-party breach database.',
    'Password characters are processed in-memory and are never transmitted over the network.'
  ];

  if (!rawPassword) {
    return {
      toolId: 'password-checker',
      toolName: 'Password Health Checker',
      inputType: 'password',
      inputSummary: 'No password entered',
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      riskScore: 0,
      confidence: 100,
      findings: [
        {
          id: 'err_empty_pwd',
          title: 'Empty Password Field',
          description: 'No password characters were provided for evaluation.',
          severity: 'info',
          source: 'deterministic'
        }
      ],
      recommendedActions: ['Enter a password to evaluate its brute-force resistance.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      timestamp: new Date().toISOString(),
      errorReason: 'Empty password string'
    };
  }

  const length = rawPassword.length;
  const hasLower = /[a-z]/.test(rawPassword);
  const hasUpper = /[A-Z]/.test(rawPassword);
  const hasNumber = /[0-9]/.test(rawPassword);
  const hasSymbol = /[^A-Za-z0-9]/.test(rawPassword);

  const { entropyBits, poolSize } = calculateEntropy(rawPassword);
  const crackTime = estimateCrackTime(entropyBits, length);

  const lowerPwd = rawPassword.toLowerCase();
  const isExactCommon = COMMON_WEAK_PASSWORDS.has(lowerPwd);
  const commonRoot = Array.from(COMMON_WEAK_PASSWORDS).find(w => w.length >= 4 && lowerPwd.includes(w));
  const isCommon = isExactCommon || Boolean(commonRoot);
  const hasRepeats = hasRepetitivePattern(rawPassword);
  const hasSequence = hasSequentialPattern(rawPassword);

  // 1. Length checks
  if (length < 8) {
    findings.push({
      id: 'pwd_critically_short',
      title: 'Insufficient Length (< 8 characters)',
      description: `At only ${length} characters, modern GPU brute-force clusters can enumerate the entire keyspace in minutes regardless of character variety.`,
      severity: 'critical',
      source: 'deterministic',
      evidence: `${length} characters`
    });
  } else if (length < 12) {
    findings.push({
      id: 'pwd_below_standard_length',
      title: 'Below Recommended Length (8-11 characters)',
      description: 'Modern security standards (NIST SP 800-63B) recommend at least 12-16 characters to resist automated offline attacks.',
      severity: 'medium',
      source: 'deterministic',
      evidence: `${length} characters`
    });
  } else {
    findings.push({
      id: 'pwd_good_length',
      title: `Strong Character Length (${length} characters)`,
      description: `Exceeds the 12-character minimum standard, significantly expanding the keyspace.`,
      severity: 'info',
      source: 'deterministic',
      evidence: `${length} characters`
    });
  }

  // 2. Common Dictionary Word Check
  if (isCommon) {
    findings.push({
      id: 'pwd_common_dictionary',
      title: 'Common Dictionary Word / Leaked Pattern',
      description: `This password matches or contains a common wordlist root ("${commonRoot || lowerPwd}"). Attackers test these first in dictionary attacks.`,
      severity: isExactCommon ? 'critical' : 'high',
      source: 'deterministic',
      evidence: `Matches root: "${commonRoot || lowerPwd}"`
    });
  }

  // 3. Sequential / Repetitive Pattern Checks
  if (hasSequence) {
    findings.push({
      id: 'pwd_sequential_pattern',
      title: 'Predictable Sequential Pattern',
      description: 'Contains adjacent sequence characters (e.g. "1234", "abcd", or "qwerty") that reduce brute-force resistance.',
      severity: 'high',
      source: 'heuristic',
      evidence: 'Keyboard / alphabetical sequence detected'
    });
  }

  if (hasRepeats) {
    findings.push({
      id: 'pwd_repetitive_characters',
      title: 'Repetitive Character Sequence',
      description: 'Contains repeating characters (e.g. "aaa", "111") which significantly reduce true entropy.',
      severity: 'medium',
      source: 'heuristic',
      evidence: 'Repeated characters detected'
    });
  }

  // 4. Character Diversity Checks
  const charTypesCount = [hasLower, hasUpper, hasNumber, hasSymbol].filter(Boolean).length;
  if (charTypesCount <= 1) {
    findings.push({
      id: 'pwd_single_charset',
      title: 'Single Character Set Used',
      description: 'The password only uses one type of character (e.g. only lowercase or only digits), drastically shrinking the search space.',
      severity: 'high',
      source: 'deterministic',
      evidence: `Character pool size: ${poolSize}`
    });
  } else if (charTypesCount <= 2) {
    findings.push({
      id: 'pwd_limited_charset',
      title: 'Limited Character Diversity',
      description: 'Only 2 character sets are used. Adding symbols, numbers, and mixed case adds orders of magnitude to crack times.',
      severity: 'low',
      source: 'deterministic',
      evidence: `Character pool size: ${poolSize}`
    });
  }

  // 5. Calculate Risk Score
  // For passwords: High risk score = weak password. Low risk score = strong password.
  let riskScore = 100;

  if (isCommon) {
    riskScore = 95;
  } else if (length < 8) {
    riskScore = 90;
  } else {
    // Score based on entropy and length
    const entropyScore = Math.min(100, Math.round((entropyBits / 80) * 100));
    // Invert so 0 = safe, 100 = danger
    riskScore = Math.max(0, 100 - entropyScore);

    // Penalties for patterns
    if (hasSequence) riskScore = Math.min(100, riskScore + 25);
    if (hasRepeats) riskScore = Math.min(100, riskScore + 15);
  }

  // Determine explicit risk level
  let riskLevel: RiskLevel = 'No obvious risk detected';
  let overallStatus: SecurityAuditResult['overallStatus'] = 'clean';

  if (riskScore >= 70) {
    riskLevel = 'High risk';
    overallStatus = 'malicious'; // in context of passwords, 'malicious' maps to critical weakness
  } else if (riskScore >= 40) {
    riskLevel = 'Suspicious';
    overallStatus = 'suspicious';
  } else if (riskScore >= 20) {
    riskLevel = 'Low risk';
    overallStatus = 'clean';
  } else {
    riskLevel = 'No obvious risk detected';
    overallStatus = 'clean';
  }

  // Formulate Recommendations
  const recommendedActions: string[] = [];
  if (riskLevel === 'High risk') {
    recommendedActions.push('Do NOT use this password for any account.');
    recommendedActions.push('Adopt a passphrase composed of 4+ random words or generate a high-entropy string using the Password Generator.');
    recommendedActions.push('Never reuse passwords across multiple services.');
  } else if (riskLevel === 'Suspicious') {
    recommendedActions.push('Increase the length to 16+ characters and introduce symbols or random casing.');
    recommendedActions.push('Avoid using familiar personal names, dates, or keyboard sequences.');
  } else {
    recommendedActions.push('Good passphrase complexity and resistance to offline brute-force estimation.');
    recommendedActions.push('Store this credential in an encrypted password manager rather than plain text.');
    recommendedActions.push('Enable two-factor authentication (2FA) wherever supported.');
  }

  // Redacted preview (e.g. "14-char password (m***9)")
  const maskedPreview = `${length}-character password (${rawPassword[0]}***${rawPassword[length - 1]})`;

  return {
    toolId: 'password-checker',
    toolName: 'Password Health Checker',
    inputType: 'password',
    inputSummary: maskedPreview,
    overallStatus,
    riskLevel,
    riskScore,
    confidence: 95,
    findings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    timestamp: new Date().toISOString(),
    rawDetails: {
      length,
      entropyBits,
      estimatedCrackTime: crackTime,
      hasLowercase: hasLower,
      hasUppercase: hasUpper,
      hasNumbers: hasNumber,
      hasSymbols: hasSymbol,
      isCommonWord: isCommon,
      hasRepetitivePattern: hasRepeats,
      hasSequentialPattern: hasSequence
    }
  };
}
