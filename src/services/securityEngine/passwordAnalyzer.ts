import type { SecurityAuditResult, SecurityFinding, RiskLevel } from './types';

const COMMON_WEAK_PASSWORDS = new Set([
  'password', 'password1', 'password123', '123456', '12345678', '123456789', '12345',
  '1234567890', 'qwerty', 'qwerty123', 'abc123', 'admin', 'admin123', 'welcome',
  'letmein', 'monkey', 'football', 'iloveyou', 'master', 'sunshine', 'princess',
  'solo', 'starwars', 'login', 'security', 'cybershield', 'secret', 'pass123',
  'changeme', 'trustno1', 'dragon', 'baseball', 'superman', 'batman', 'access',
  'shadow', 'michael', 'jennifer', 'jordan', 'hunter', 'charlie', 'robert',
]);

const SEQUENTIAL_PATTERNS = [
  '1234567890',
  '0987654321',
  'abcdefghijklmnopqrstuvwxyz',
  'zyxwvutsrqponmlkjihgfedcba',
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
  '1qaz2wsx3edc',
];

function normalizeLeetspeak(pwd: string): string {
  return pwd
    .toLowerCase()
    .replace(/@/g, 'a')
    .replace(/4/g, 'a')
    .replace(/3/g, 'e')
    .replace(/1/g, 'i')
    .replace(/!/g, 'i')
    .replace(/0/g, 'o')
    .replace(/\$/g, 's')
    .replace(/5/g, 's')
    .replace(/7/g, 't');
}

function hasSequentialPattern(pwd: string): boolean {
  const lower = pwd.toLowerCase();
  for (const seq of SEQUENTIAL_PATTERNS) {
    for (let i = 0; i <= seq.length - 3; i++) {
      if (lower.includes(seq.substring(i, i + 3))) {
        return true;
      }
    }
  }
  return false;
}

function hasRepetitivePattern(pwd: string): boolean {
  return /(.)\1{2,}/.test(pwd);
}

function hasDateOrYearPattern(pwd: string): boolean {
  return /(?:19[5-9]\d|20[0-2]\d)/.test(pwd);
}

function calculateEntropy(pwd: string): { entropyBits: number; poolSize: number } {
  let poolSize = 0;
  if (/[a-z]/.test(pwd)) poolSize += 26;
  if (/[A-Z]/.test(pwd)) poolSize += 26;
  if (/[0-9]/.test(pwd)) poolSize += 10;
  if (/[^A-Za-z0-9]/.test(pwd)) poolSize += 33;

  if (poolSize === 0 || pwd.length === 0) {
    return { entropyBits: 0, poolSize: 0 };
  }

  const uniqueChars = new Set(pwd).size;
  const uniquenessFactor = Math.min(1, 0.55 + (uniqueChars / pwd.length) * 0.45);
  const entropyBits = Math.round(pwd.length * (Math.log(poolSize) / Math.LN2) * uniquenessFactor);
  return { entropyBits, poolSize };
}

function estimateCrackTime(entropyBits: number, length: number, isCommon: boolean): string {
  if (length === 0 || isCommon) return 'Under a second (Dictionary match)';
  if (entropyBits < 28) return 'Under a second (Instant)';
  if (entropyBits < 36) return 'Few seconds to minutes';
  if (entropyBits < 45) return 'Several minutes to a few hours';
  if (entropyBits < 55) return 'Several days to a few weeks';
  if (entropyBits < 65) return 'Several months to a few years';
  if (entropyBits < 80) return 'Centuries';
  return 'Millennia (400,000+ Years)';
}

/**
 * 100% Client-Side Password Health Checker.
 * Raw passwords NEVER leave browser memory and are NEVER included in findings, logs, or summaries.
 */
export function analyzePasswordHealth(rawPassword: string): SecurityAuditResult {
  const findings: SecurityFinding[] = [];
  const limitations: string[] = [
    'Password strength, guessability, and entropy calculations execute 100% locally in browser memory.',
    'Raw passwords are NEVER sent to AI services, external APIs, or stored in Firestore scan history.',
    'Local checking does not query live third-party credential breach databases.',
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
          source: 'deterministic',
        },
      ],
      recommendedActions: ['Enter a password to evaluate its guessability and entropy locally.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Not applicable (100% local evaluation)',
      timestamp: new Date().toISOString(),
      errorReason: 'Empty password string',
    };
  }

  const length = rawPassword.length;
  const hasLower = /[a-z]/.test(rawPassword);
  const hasUpper = /[A-Z]/.test(rawPassword);
  const hasNumber = /[0-9]/.test(rawPassword);
  const hasSymbol = /[^A-Za-z0-9]/.test(rawPassword);

  const { entropyBits, poolSize } = calculateEntropy(rawPassword);
  const lowerPwd = rawPassword.toLowerCase();
  const leetPwd = normalizeLeetspeak(rawPassword);

  const isExactCommon = COMMON_WEAK_PASSWORDS.has(lowerPwd) || COMMON_WEAK_PASSWORDS.has(leetPwd);
  const commonRoot = Array.from(COMMON_WEAK_PASSWORDS).find(
    (w) => w.length >= 4 && (lowerPwd.includes(w) || leetPwd.includes(w))
  );
  const isCommon = isExactCommon || Boolean(commonRoot);
  const hasRepeats = hasRepetitivePattern(rawPassword);
  const hasSequence = hasSequentialPattern(rawPassword);
  const hasYear = hasDateOrYearPattern(rawPassword);
  const crackTime = estimateCrackTime(entropyBits, length, isExactCommon);

  if (length < 8) {
    findings.push({
      id: 'pwd_critically_short',
      title: 'Insufficient Length (< 8 characters)',
      description: `At ${length} characters, modern GPU cracking rigs can exhaust the keyspace rapidly regardless of symbol usage.`,
      severity: 'critical',
      source: 'deterministic',
      evidence: `${length} characters`,
    });
  } else if (length < 12) {
    findings.push({
      id: 'pwd_below_standard_length',
      title: 'Below Recommended Length (8-11 characters)',
      description: 'Security guidelines recommend at least 12-16 characters to resist offline cracking.',
      severity: 'medium',
      source: 'deterministic',
      evidence: `${length} characters`,
    });
  } else {
    findings.push({
      id: 'pwd_good_length',
      title: `Strong Character Length (${length} characters)`,
      description: 'Meets or exceeds the 12-character minimum guideline.',
      severity: 'info',
      source: 'deterministic',
      evidence: `${length} characters`,
    });
  }

  if (isCommon) {
    findings.push({
      id: 'pwd_common_dictionary',
      title: 'Common Dictionary Word / Predictable Root',
      description: 'Contains or matches a frequently targeted dictionary password or simple substitution pattern tested early in credential-stuffing attacks.',
      severity: isExactCommon ? 'critical' : 'high',
      source: 'deterministic',
      evidence: `Dictionary pattern matched (details withheld for privacy)`,
    });
  }

  if (hasSequence) {
    findings.push({
      id: 'pwd_sequential_pattern',
      title: 'Predictable Sequential Pattern',
      description: 'Contains sequential alphanumeric or keyboard-walk characters (e.g., 123, abc, qwerty).',
      severity: 'high',
      source: 'heuristic',
      evidence: 'Keyboard or alphabetical sequence detected',
    });
  }

  if (hasRepeats) {
    findings.push({
      id: 'pwd_repetitive_characters',
      title: 'Repetitive Character Sequence',
      description: 'Contains 3+ identical consecutive characters, lowering effective entropy.',
      severity: 'medium',
      source: 'heuristic',
      evidence: 'Repeated character cluster detected',
    });
  }

  if (hasYear) {
    findings.push({
      id: 'pwd_year_pattern',
      title: 'Year / Date Pattern Detected',
      description: 'Appending a 4-digit year (e.g., 1995 or 2026) is one of the most predictable password mutations tested by attackers.',
      severity: 'low',
      source: 'heuristic',
      evidence: '4-digit year sequence present',
    });
  }

  const charTypesCount = [hasLower, hasUpper, hasNumber, hasSymbol].filter(Boolean).length;
  if (charTypesCount <= 1) {
    findings.push({
      id: 'pwd_single_charset',
      title: 'Single Character Set Used',
      description: 'Only one character class is used, heavily restricting the search space.',
      severity: 'high',
      source: 'deterministic',
      evidence: `Character pool size: ${poolSize}`,
    });
  } else if (charTypesCount <= 2) {
    findings.push({
      id: 'pwd_limited_charset',
      title: 'Limited Character Diversity',
      description: 'Only 2 character sets are used. Adding uppercase/lowercase, digits, or symbols increases brute-force resistance.',
      severity: 'low',
      source: 'deterministic',
      evidence: `Character pool size: ${poolSize}`,
    });
  }

  // Risk score calculation (0 = strong/no risk, 100 = weak/high risk)
  let riskScore: number;
  if (isExactCommon) {
    riskScore = 96;
  } else if (length < 8) {
    riskScore = 90;
  } else {
    const entropyScore = Math.min(100, Math.round((entropyBits / 80) * 100));
    riskScore = Math.max(0, 100 - entropyScore);
    if (isCommon) riskScore = Math.max(riskScore, 75);
    if (hasSequence) riskScore = Math.min(100, riskScore + 20);
    if (hasRepeats) riskScore = Math.min(100, riskScore + 15);
    if (hasYear) riskScore = Math.min(100, riskScore + 8);
  }

  let riskLevel: RiskLevel = 'No obvious risk detected';
  let overallStatus: SecurityAuditResult['overallStatus'] = 'clean';

  if (riskScore >= 70) {
    riskLevel = 'High risk';
    overallStatus = 'malicious';
  } else if (riskScore >= 40) {
    riskLevel = 'Suspicious';
    overallStatus = 'suspicious';
  } else if (riskScore >= 20) {
    riskLevel = 'Low risk';
    overallStatus = 'clean';
  }

  const recommendedActions: string[] = [];
  if (riskLevel === 'High risk') {
    recommendedActions.push('Replace this password immediately across any accounts where it is used.');
    recommendedActions.push('Generate a 16+ character random password using the Secure Password Generator.');
    recommendedActions.push('Enable multi-factor authentication (MFA) on important accounts.');
  } else if (riskLevel === 'Suspicious' || riskLevel === 'Low risk') {
    recommendedActions.push('Increase length to 16+ characters or combine 4+ unrelated random words.');
    recommendedActions.push('Avoid common dictionary roots, years, or keyboard sequences.');
  } else {
    recommendedActions.push('Strong estimated resistance against offline brute-force attacks.');
    recommendedActions.push('Store unique passwords in an encrypted password manager and enable 2FA.');
  }

  const maskedPreview = `${length}-character password (${rawPassword[0]}***${rawPassword[length - 1]})`;

  return {
    toolId: 'password-checker',
    toolName: 'Password Health Checker',
    inputType: 'password',
    inputSummary: maskedPreview,
    overallStatus,
    riskLevel,
    riskScore,
    confidence: 94,
    findings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    externalVerificationStatus: 'Local-only entropy & guessability check (never transmitted).',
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
      hasSequentialPattern: hasSequence,
      hasYearPattern: hasYear,
    },
  };
}
