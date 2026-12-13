import type { ScanRecord } from '../firebase/scanService';

export function isPasswordEvaluationScan(scan: ScanRecord): boolean {
  return scan.toolId === 'password-checker';
}

export function isSecretExposureScan(scan: ScanRecord): boolean {
  return scan.toolId === 'secret-detector';
}

export function isThreatScan(scan: ScanRecord): boolean {
  return !isPasswordEvaluationScan(scan) && !isSecretExposureScan(scan);
}

/**
 * Resolves user-facing classification text for both newly recorded and legacy Firestore scans,
 * ensuring password checks are never presented as malicious activity.
 */
export function getScanDisplayClassification(scan: ScanRecord): string {
  if (scan.toolId === 'password-checker') {
    const match = scan.inputSummary.match(/\((Very Weak|Weak|Fair|Strong|Very Strong)\)/i);
    if (match) {
      return `Strength: ${match[1]}`;
    }
    if (scan.riskLevel === 'High risk' || scan.riskLevel === 'Confirmed malicious') {
      return 'Strength: Weak / Guessable';
    }
    if (scan.riskLevel === 'Suspicious') {
      return 'Strength: Fair';
    }
    return 'Password Health Audit';
  }

  if (scan.toolId === 'secret-detector') {
    if (scan.riskLevel === 'High risk' || scan.riskLevel === 'Confirmed malicious') {
      return 'High Exposure Risk';
    }
    if (scan.riskLevel === 'Suspicious') {
      return 'Moderate Exposure Risk';
    }
    if (scan.riskLevel === 'Low risk') {
      return 'Low Exposure Risk';
    }
    return scan.riskLevel;
  }

  return scan.riskLevel;
}

export function isWeakPasswordScan(scan: ScanRecord): boolean {
  if (scan.toolId !== 'password-checker') return false;
  if (/\((Very Weak|Weak|Fair)\)/i.test(scan.inputSummary)) return true;
  if (scan.riskLevel === 'High risk' || scan.riskLevel === 'Suspicious') return true;
  return scan.findings.some(
    (f) => f.severity === 'high' || f.severity === 'critical' || f.severity === 'medium'
  );
}
