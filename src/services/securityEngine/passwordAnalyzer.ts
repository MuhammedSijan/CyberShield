import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import * as zxcvbnCommonPackage from '@zxcvbn-ts/language-common';
import * as zxcvbnEnPackage from '@zxcvbn-ts/language-en';
import type {
  AttackScenarioEstimate,
  PasswordStrengthLabel,
  PasswordStrengthMetrics,
  RiskLevel,
  SecurityAuditResult,
  SecurityFinding,
} from './types';

let zxcvbnInstance: ZxcvbnFactory | null = null;
function getZxcvbnEngine(): ZxcvbnFactory {
  if (!zxcvbnInstance) {
    zxcvbnInstance = new ZxcvbnFactory({
      translations: zxcvbnEnPackage.translations,
      graphs: zxcvbnCommonPackage.adjacencyGraphs,
      dictionary: {
        ...zxcvbnCommonPackage.dictionary,
        ...zxcvbnEnPackage.dictionary,
        userInputs: ['cybershield', 'shieldai'],
      },
    });
  }
  return zxcvbnInstance;
}

export const PASSWORD_ANALYZER_VERSION = '2.0.0';

function mapZxcvbnScoreToLabel(score: 0 | 1 | 2 | 3 | 4): PasswordStrengthLabel {
  switch (score) {
    case 0:
      return 'Very Weak';
    case 1:
      return 'Weak';
    case 2:
      return 'Fair';
    case 3:
      return 'Strong';
    case 4:
    default:
      return 'Very Strong';
  }
}

function formatCrackTime(entry?: { base: number | null; display: string }): string {
  if (!entry) return 'Unknown';
  const display = entry.display?.trim();
  if (display) return display;
  return entry.base !== null ? String(entry.base) : 'Unknown';
}

function estimateBasicCharsetEntropy(pwd: string): number {
  let poolSize = 0;
  if (/[a-z]/.test(pwd)) poolSize += 26;
  if (/[A-Z]/.test(pwd)) poolSize += 26;
  if (/[0-9]/.test(pwd)) poolSize += 10;
  if (/[^A-Za-z0-9]/.test(pwd)) poolSize += 33;
  if (poolSize === 0 || pwd.length === 0) return 0;
  return Math.round(pwd.length * (Math.log(poolSize) / Math.LN2));
}

function formatPatternLabel(pattern: string): string {
  switch (pattern) {
    case 'dictionary':
      return 'Dictionary Word';
    case 'spatial':
      return 'Keyboard Walk';
    case 'repeat':
      return 'Repeated Sequence';
    case 'sequence':
      return 'Sequential Characters';
    case 'date':
      return 'Date / Year Pattern';
    case 'regex':
      return 'Predictable Pattern';
    case 'bruteforce':
      return 'Random / Unstructured Segment';
    default:
      return pattern;
  }
}

/**
 * 100% Client-Side NIST/OWASP-aligned Password Health Checker powered by zxcvbn-ts.
 *
 * Privacy guarantees:
 * - Raw passwords, hashes, and character fragments (prefixes/suffixes) NEVER leave browser memory.
 * - Never transmitted to ShieldAI, external APIs, or stored in Firestore input summaries.
 * - Weak passwords are classified by strength ('Very Weak'..'Very Strong'), never as malicious activity.
 */
export function analyzePasswordHealth(rawPassword: string): SecurityAuditResult {
  const engine = getZxcvbnEngine();

  const limitations: string[] = [
    'Password guessability, pattern segmentation, and scenario crack estimates execute 100% locally in browser memory via zxcvbn-ts.',
    'Raw passwords, hashes, and character prefixes/suffixes are NEVER transmitted to AI services, external breach APIs, or persisted to Firestore.',
    'Crack-time estimates depend heavily on attacker hardware, hash function (e.g., Argon2id vs SHA-256), and online rate-limiting; treat them as comparative bounds rather than exact predictions.',
    'Per NIST SP 800-63B guidance, long multi-word passphrases are not penalized solely for omitting uppercase characters or punctuation.',
  ];

  if (!rawPassword) {
    const emptyMetrics: PasswordStrengthMetrics = {
      strengthLabel: 'Very Weak',
      strengthScore: 0,
      zxcvbnScore: 0,
      guessesLog10: 0,
      entropyBits: 0,
      entropyNote: 'No input provided.',
      length: 0,
      isPassphraseCandidate: false,
      nistCompliantLength: false,
      detectedPatterns: [],
      attackScenarios: [],
      feedbackWarning: 'Enter a password to evaluate.',
      feedbackSuggestions: ['Use at least 12-16 characters or 4+ unrelated random words.'],
    };

    return {
      toolId: 'password-checker',
      toolName: 'Password Health Checker',
      inputType: 'password',
      assessmentKind: 'password-health',
      inputSummary: 'Empty password field',
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      displayClassification: 'Analysis failed',
      riskScore: 0,
      confidence: 0,
      ruleEngineVersion: PASSWORD_ANALYZER_VERSION,
      passwordMetrics: emptyMetrics,
      checkCoverage: {
        completed: [],
        unavailable: [],
        notApplicable: ['External breach lookup (disabled for client privacy)'],
      },
      findings: [
        {
          id: 'pwd.empty_input',
          ruleId: 'pwd.empty_input',
          ruleVersion: PASSWORD_ANALYZER_VERSION,
          category: 'password',
          title: 'Empty Password Field',
          description: 'No password characters were entered for local evaluation.',
          severity: 'info',
          source: 'deterministic',
        },
      ],
      recommendedActions: ['Enter a password or passphrase to inspect its guessability locally.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Not applicable (100% local evaluation)',
      timestamp: new Date().toISOString(),
      errorReason: 'Empty password string',
    };
  }

  const zRes = engine.check(rawPassword);
  const length = rawPassword.length;
  const hasLower = /[a-z]/.test(rawPassword);
  const hasUpper = /[A-Z]/.test(rawPassword);
  const hasNumber = /[0-9]/.test(rawPassword);
  const hasSymbol = /[^A-Za-z0-9]/.test(rawPassword);

  const guessesLog10 = Number(zRes.guessesLog10.toFixed(2));
  // Effective log2 guess entropy derived from zxcvbn guesses estimate
  const effectiveEntropyBits = Math.max(0, Math.round(zRes.guessesLog10 * 3.321928));
  const rawCharsetEntropy = estimateBasicCharsetEntropy(rawPassword);

  // NIST SP 800-63B minimum length is 8 (15-16+ preferred for passphrases)
  const nistCompliantLength = length >= 8;
  const hasMultiWordSeparators = /[\s_-]/.test(rawPassword.trim());
  const isPassphraseCandidate = length >= 15 && (hasMultiWordSeparators || zRes.sequence.length >= 3);

  // Calibrate zxcvbn score against NIST hard length floor (< 8 chars maxes at 'Very Weak')
  let calibratedScore: 0 | 1 | 2 | 3 | 4 = zRes.score as 0 | 1 | 2 | 3 | 4;
  if (length < 8 && calibratedScore > 0) {
    calibratedScore = 0;
  } else if (length < 10 && calibratedScore > 2) {
    calibratedScore = 2;
  }

  const strengthLabel = mapZxcvbnScoreToLabel(calibratedScore);

  // Smooth 0..100 meter where higher = stronger (based on log10 guesses up to 16 = ~53+ bits / 10^14+ guesses)
  let strengthScore = Math.min(100, Math.max(4, Math.round((guessesLog10 / 13.5) * 100)));
  if (length < 8) {
    strengthScore = Math.min(strengthScore, 22);
  } else if (calibratedScore === 0) {
    strengthScore = Math.min(strengthScore, 20);
  } else if (calibratedScore === 1) {
    strengthScore = Math.max(22, Math.min(strengthScore, 42));
  } else if (calibratedScore === 2) {
    strengthScore = Math.max(45, Math.min(strengthScore, 64));
  } else if (calibratedScore === 3) {
    strengthScore = Math.max(66, Math.min(strengthScore, 84));
  } else {
    strengthScore = Math.max(85, Math.min(100, strengthScore));
  }

  const fastCrack = formatCrackTime(zRes.crackTimes.offlineFastHashingXPerSecond);
  const slowCrack = formatCrackTime(zRes.crackTimes.offlineSlowHashingXPerSecond);
  const onlineUnthrottledCrack = formatCrackTime(zRes.crackTimes.onlineNoThrottlingXPerSecond);
  const onlineThrottledCrack = formatCrackTime(zRes.crackTimes.onlineThrottlingXPerHour);

  const attackScenarios: AttackScenarioEstimate[] = [
    {
      scenario: 'Offline Fast Hashing (GPU rig)',
      rateLabel: '10^10 guesses/sec',
      estimatedTime: fastCrack,
      assumptions: 'Leaked unsalted or fast-hash database (e.g., raw MD5/SHA-256) with multi-GPU cracking.',
    },
    {
      scenario: 'Offline Slow Hashing (bcrypt / Argon2)',
      rateLabel: '10^4 guesses/sec',
      estimatedTime: slowCrack,
      assumptions: 'Properly salted memory-hard / key-stretched storage (OWASP recommendation).',
    },
    {
      scenario: 'Online Unthrottled Endpoint',
      rateLabel: '10 guesses/sec',
      estimatedTime: onlineUnthrottledCrack,
      assumptions: 'Network login service without strict lockout or CAPTCHA throttling.',
    },
    {
      scenario: 'Online Throttled Service',
      rateLabel: '100 guesses/hour',
      estimatedTime: onlineThrottledCrack,
      assumptions: 'Protected login endpoint enforcing progressive backoff / rate limiting.',
    },
  ];

  // Never store raw password substrings from match tokens in persistent findings;
  // only show safe token length / structural description cleanly for local inspection.
  const detectedPatterns = zRes.sequence
    .filter((seq) => seq.pattern !== 'bruteforce')
    .slice(0, 6)
    .map((seq) => {
      const tokenLen = seq.token?.length ?? 0;
      const patternName = formatPatternLabel(seq.pattern);
      let detail = `Matched ${seq.pattern} sequence (${tokenLen} chars)`;
      if (seq.pattern === 'dictionary') {
        detail = `${seq.dictionaryName ? `${seq.dictionaryName} dictionary` : 'Dictionary'} entry (${tokenLen} chars${seq.l33t ? ', l33tspeak substitution' : ''}${seq.reversed ? ', reversed' : ''})`;
      } else if (seq.pattern === 'spatial') {
        detail = `${seq.graph || 'Keyboard'} adjacency walk across ${seq.turns ?? 1} turn(s)`;
      } else if (seq.pattern === 'repeat') {
        detail = `Repeated character or pattern unit (${seq.repeatCount ?? 2}x)`;
      } else if (seq.pattern === 'sequence') {
        detail = `Ascending or descending sequential characters (${tokenLen} chars)`;
      } else if (seq.pattern === 'date') {
        detail = 'Calendar date or year sequence detected';
      }
      return {
        pattern: patternName,
        tokenPreview: `${tokenLen}-char segment`,
        detail,
      };
    });

  const findings: SecurityFinding[] = [];

  if (!nistCompliantLength) {
    findings.push({
      id: 'pwd.length_below_nist_min',
      ruleId: 'pwd.length_below_nist_min',
      ruleVersion: PASSWORD_ANALYZER_VERSION,
      category: 'password',
      title: `Insufficient Length (${length} chars, below NIST 8-char floor)`,
      description: 'NIST SP 800-63B sets 8 characters as the strict minimum (and 12-16+ characters for strong resistance). Short strings are rapidly exhausted offline regardless of symbols.',
      severity: 'critical',
      source: 'deterministic',
      evidence: `Length: ${length} characters`,
      remediation: 'Extend length to 12-16+ random characters or use a 4+ word passphrase.',
    });
  } else if (length < 12 && !isPassphraseCandidate) {
    findings.push({
      id: 'pwd.length_moderate',
      ruleId: 'pwd.length_moderate',
      ruleVersion: PASSWORD_ANALYZER_VERSION,
      category: 'password',
      title: `Moderate Length (${length} characters)`,
      description: 'Meets the 8-character floor, though OWASP and NIST recommend 12-16+ characters or multi-word passphrases for stronger offline protection.',
      severity: 'medium',
      source: 'deterministic',
      evidence: `Length: ${length} characters`,
    });
  } else {
    findings.push({
      id: 'pwd.length_strong',
      ruleId: 'pwd.length_strong',
      ruleVersion: PASSWORD_ANALYZER_VERSION,
      category: 'password',
      title: isPassphraseCandidate
        ? `Long Passphrase Length (${length} characters)`
        : `Recommended Length (${length} characters)`,
      description: isPassphraseCandidate
        ? 'Multi-segment length provides strong resistance against guessing without relying on forced symbol rules.'
        : 'Meets or exceeds the 12-character baseline.',
      severity: 'info',
      source: 'deterministic',
      evidence: `Length: ${length} characters`,
    });
  }

  for (let i = 0; i < detectedPatterns.length; i++) {
    const p = detectedPatterns[i];
    const sev =
      p.pattern === 'Dictionary Word' || p.pattern === 'Keyboard Walk'
        ? calibratedScore <= 1
          ? 'high'
          : 'medium'
        : 'low';
    findings.push({
      id: `pwd.pattern_${i + 1}`,
      ruleId: `pwd.pattern.${p.pattern.toLowerCase().replace(/\s+/g, '_')}`,
      ruleVersion: PASSWORD_ANALYZER_VERSION,
      category: 'password',
      title: `Predictable Segment: ${p.pattern}`,
      description: `${p.detail}. Patterned segments reduce attacker search space below naive character-pool entropy.`,
      severity: sev,
      source: 'heuristic',
      evidence: `${p.tokenPreview} (${p.detail})`,
    });
  }

  // NIST rule: only mention charset diversity if overall guessability is low (<= 2) and NOT a strong passphrase
  const charTypesCount = [hasLower, hasUpper, hasNumber, hasSymbol].filter(Boolean).length;
  if (calibratedScore <= 1 && charTypesCount <= 1) {
    findings.push({
      id: 'pwd.single_charset',
      ruleId: 'pwd.single_charset',
      ruleVersion: PASSWORD_ANALYZER_VERSION,
      category: 'password',
      title: 'Narrow Character Space',
      description: 'Short password restricted to a single character class is quickly covered by brute-force masks.',
      severity: 'high',
      source: 'deterministic',
      evidence: `1 character class across ${length} characters`,
    });
  }

  const recommendations: string[] = [];
  if (zRes.feedback.warning) {
    recommendations.push(zRes.feedback.warning);
  }
  for (const s of zRes.feedback.suggestions) {
    if (!recommendations.includes(s)) recommendations.push(s);
  }
  if (calibratedScore <= 2) {
    recommendations.push('Use a 16+ character generated password or combine 4+ unrelated words into a random passphrase.');
    recommendations.push('Never reuse passwords across accounts and enable multi-factor authentication (MFA).');
  } else {
    recommendations.push('Strong estimated guess resistance; store uniquely in a password manager and enable MFA.');
  }

  // Map internal compatibility fields WITHOUT flagging weak passwords as 'malicious'
  const compatRiskLevel: RiskLevel =
    calibratedScore <= 1 ? 'Suspicious' : calibratedScore === 2 ? 'Low risk' : 'No obvious risk detected';

  const metrics: PasswordStrengthMetrics = {
    strengthLabel,
    strengthScore,
    zxcvbnScore: calibratedScore,
    guessesLog10,
    entropyBits: effectiveEntropyBits,
    entropyNote: `Effective guess entropy (~${effectiveEntropyBits} bits via zxcvbn log2(guesses); raw charset ceiling ${rawCharsetEntropy} bits assumes uniform randomness).`,
    length,
    isPassphraseCandidate,
    nistCompliantLength,
    detectedPatterns,
    attackScenarios,
    feedbackWarning: zRes.feedback.warning || undefined,
    feedbackSuggestions: zRes.feedback.suggestions,
  };

  // STRICT PRIVACY: No password characters, hashes, or masked prefixes/suffixes (no p***3)
  const sanitizedSummary = `${length}-character password evaluation (${strengthLabel})`;

  return {
    toolId: 'password-checker',
    toolName: 'Password Health Checker',
    inputType: 'password',
    assessmentKind: 'password-health',
    inputSummary: sanitizedSummary,
    overallStatus: 'clean',
    riskLevel: compatRiskLevel,
    displayClassification: strengthLabel,
    riskScore: Math.max(0, 100 - strengthScore),
    confidence: 100,
    ruleEngineVersion: PASSWORD_ANALYZER_VERSION,
    passwordMetrics: metrics,
    checkCoverage: {
      completed: [
        'NIST SP 800-63B length check',
        'zxcvbn-ts dictionary, spatial walk, sequence & repetition segmentation',
        'Scenario-based crack resistance modeling',
      ],
      unavailable: [],
      notApplicable: ['Live breach API lookup (skipped to protect password privacy)'],
    },
    findings,
    recommendedActions: recommendations.slice(0, 4),
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    externalVerificationStatus: 'Local-only evaluation (password never leaves browser memory)',
    timestamp: new Date().toISOString(),
    rawDetails: {
      length,
      entropyBits: effectiveEntropyBits,
      rawCharsetEntropy,
      guessesLog10,
      strengthLabel,
      strengthScore,
      zxcvbnScore: calibratedScore,
      estimatedCrackTime: slowCrack,
      hasLowercase: hasLower,
      hasUppercase: hasUpper,
      hasNumbers: hasNumber,
      hasSymbols: hasSymbol,
      isCommonWord: detectedPatterns.some((p) => p.pattern === 'Dictionary Word'),
      hasRepetitivePattern: detectedPatterns.some((p) => p.pattern === 'Repeated Sequence'),
      hasSequentialPattern: detectedPatterns.some((p) => p.pattern === 'Sequential Characters' || p.pattern === 'Keyboard Walk'),
      hasYearPattern: detectedPatterns.some((p) => p.pattern === 'Date / Year Pattern'),
    },
  };
}
