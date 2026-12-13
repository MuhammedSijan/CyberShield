import { db } from './firebase';
import { collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import type {
  RiskLevel,
  SecurityAuditResult,
  SecurityFinding,
  SecurityInputType,
  SecurityToolId,
} from '../services/securityEngine/types';

export interface ScanRecord {
  id: string;
  toolId: SecurityToolId;
  toolName: string;
  inputType: SecurityInputType;
  inputSummary: string;
  overallStatus: SecurityAuditResult['overallStatus'];
  riskLevel: RiskLevel;
  riskScore: number;
  confidence: number;
  findings: SecurityFinding[];
  recommendedActions: string[];
  analysisLimitations: string[];
  externalVerificationPerformed: boolean;
  externalVerificationStatus: string;
  aiSummary?: string;
  timestamp: string;
}

/**
 * Persists a redacted SecurityAuditResult to Firestore under users/{uid}/history/{scanId}.
 * Never stores raw passwords, generated passwords, or raw API secrets.
 */
export const saveScanToFirestore = async (
  uid: string,
  audit: SecurityAuditResult,
  aiSummary?: string
): Promise<{ reportId: string }> => {
  if (!uid) throw new Error('User UID is required to save scans.');

  const historyColRef = collection(db, 'users', uid, 'history');
  const docRef = doc(historyColRef);
  const reportId = docRef.id;

  // Sanitize findings for Firestore size & privacy
  const sanitizedFindings = audit.findings.slice(0, 20).map((f) => ({
    id: f.id,
    title: f.title,
    description: f.description,
    severity: f.severity,
    source: f.source,
    ...(f.evidence ? { evidence: f.evidence.slice(0, 240) } : {}),
    ...(f.location ? { location: f.location } : {}),
    ...(f.remediation ? { remediation: f.remediation.slice(0, 240) } : {}),
  }));

  const docData = {
    reportId,
    uid,
    toolId: audit.toolId,
    toolName: audit.toolName,
    inputType: audit.inputType,
    inputSummary: audit.inputSummary,
    overallStatus: audit.overallStatus,
    riskLevel: audit.riskLevel,
    riskScore: audit.riskScore,
    confidence: audit.confidence,
    findings: sanitizedFindings,
    recommendedActions: audit.recommendedActions.slice(0, 10),
    analysisLimitations: audit.analysisLimitations.slice(0, 10),
    externalVerificationPerformed: audit.externalVerificationPerformed,
    externalVerificationStatus:
      audit.externalVerificationStatus || 'Local deterministic analysis',
    ...(aiSummary ? { aiSummary: aiSummary.slice(0, 500) } : {}),
    timestamp: serverTimestamp(),
    clientTimestamp: audit.timestamp,
  };

  await setDoc(docRef, docData);
  return { reportId };
};
