import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { db } from '../firebase/firebase';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { saveScanToFirestore, type ScanRecord } from '../firebase/scanService';
import type { RiskLevel, SecurityAuditResult, SecurityToolId } from '../services/securityEngine/types';
import {
  isPasswordEvaluationScan,
  isSecretExposureScan,
  isThreatScan,
  isWeakPasswordScan,
} from '../utils/scanClassification';

export type { ScanRecord };

interface RiskDistribution {
  cleanOrLow: number;
  suspicious: number;
  highOrMalicious: number;
  inconclusiveOrFailed: number;
}

interface PasswordStats {
  total: number;
  strongCount: number;
  weakOrFairCount: number;
}

interface SecretStats {
  total: number;
  exposedCount: number;
  cleanCount: number;
}

export interface AssistantConversationEntry {
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  source?: 'gemini' | 'fallback';
  indicators?: string[];
  recommendations?: string[];
  immediateActions?: string[];
  retryQuestion?: string;
}

function createDefaultAssistantGreeting(
  text = 'Ask about security concepts or why a scan was flagged—explanations reference your active report without overriding CyberShield’s deterministic risk engine.'
): AssistantConversationEntry {
  return {
    role: 'model',
    text,
    timestamp: new Date().toISOString(),
  };
}

interface SecurityContextType {
  scans: ScanRecord[];
  historyLoading: boolean;
  historyError: string | null;
  selectedScanForAi: ScanRecord | null;
  setSelectedScanForAi: (scan: ScanRecord | null) => void;
  isAiDrawerOpen: boolean;
  setIsAiDrawerOpen: (open: boolean) => void;
  assistantMessages: AssistantConversationEntry[];
  setAssistantMessages: React.Dispatch<React.SetStateAction<AssistantConversationEntry[]>>;
  resetAssistantMessages: (notice?: string) => void;
  assistantServiceHealth: 'unknown' | 'available' | 'unavailable';
  setAssistantServiceHealth: React.Dispatch<React.SetStateAction<'unknown' | 'available' | 'unavailable'>>;
  openAiWithScan: (scan: ScanRecord | null) => void;
  saveAuditResult: (audit: SecurityAuditResult, aiSummary?: string) => Promise<ScanRecord>;
  deleteScan: (scanId: string) => Promise<void>;
  clearScans: () => Promise<void>;
  totalScans: number;
  threatTotalScans: number;
  riskDistribution: RiskDistribution;
  passwordStats: PasswordStats;
  secretStats: SecretStats;
  averageRiskScore: number | null;
}

const SecurityContext = createContext<SecurityContextType | undefined>(undefined);

export const useSecurity = () => {
  const context = useContext(SecurityContext);
  if (!context) {
    throw new Error('useSecurity must be used within a SecurityProvider');
  }
  return context;
};

function mapLegacyRiskLevel(raw: string): RiskLevel {
  switch (raw) {
    case 'No obvious risk detected':
    case 'Low risk':
    case 'Suspicious':
    case 'High risk':
    case 'Confirmed malicious':
    case 'Inconclusive':
    case 'Analysis failed':
      return raw;
    case 'Danger':
      return 'High risk';
    case 'Safe':
      return 'No obvious risk detected';
    default:
      return 'Inconclusive';
  }
}

function mapLegacyToolId(scanType: string): SecurityToolId {
  switch (scanType.toLowerCase()) {
    case 'url':
      return 'url-analyzer';
    case 'phishing':
      return 'phishing-detector';
    case 'qr':
      return 'qr-scanner';
    case 'file':
      return 'file-analyzer';
    case 'password':
      return 'password-checker';
    case 'secret':
      return 'secret-detector';
    default:
      return 'url-analyzer';
  }
}

function extractIsoTimestamp(data: Record<string, unknown>): string {
  const ts = data.timestamp as { toDate?: () => Date; seconds?: number } | string | undefined;
  if (ts && typeof ts === 'object' && typeof ts.toDate === 'function') {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string') {
    return ts;
  }
  if (ts && typeof ts === 'object' && typeof ts.seconds === 'number') {
    return new Date(ts.seconds * 1000).toISOString();
  }
  if (typeof data.clientTimestamp === 'string') {
    return data.clientTimestamp;
  }
  return new Date().toISOString();
}

export const SecurityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, user } = useAuth();
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [selectedScanForAi, setSelectedScanForAi] = useState<ScanRecord | null>(null);
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [assistantMessages, setAssistantMessages] = useState<AssistantConversationEntry[]>(() => [
    createDefaultAssistantGreeting(),
  ]);
  const [assistantServiceHealth, setAssistantServiceHealth] = useState<
    'unknown' | 'available' | 'unavailable'
  >('unknown');

  const resetAssistantMessages = useCallback((notice?: string) => {
    setAssistantMessages([createDefaultAssistantGreeting(notice)]);
  }, []);

  const openAiWithScan = useCallback((scan: ScanRecord | null) => {
    setSelectedScanForAi(scan);
    setIsAiDrawerOpen(true);
  }, []);

  useEffect(() => {
    if (!firebaseUser) {
      setScans([]);
      setSelectedScanForAi(null);
      setIsAiDrawerOpen(false);
      setAssistantMessages([createDefaultAssistantGreeting()]);
      setAssistantServiceHealth('unknown');
      setHistoryLoading(false);
      setHistoryError(null);
      return;
    }

    setHistoryLoading(true);
    setHistoryError(null);

    const historyColRef = collection(db, 'users', firebaseUser.uid, 'history');
    const q = query(historyColRef, orderBy('timestamp', 'desc'), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const mapped: ScanRecord[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const riskLevel = mapLegacyRiskLevel(String(data.riskLevel || 'Inconclusive'));
          const toolId = (data.toolId as SecurityToolId) || mapLegacyToolId(String(data.scanType || 'url'));
          const inputType = data.inputType || 'url';

          return {
            id: String(data.reportId || docSnap.id),
            toolId,
            toolName: String(data.toolName || 'Security Scanner'),
            inputType,
            inputSummary: String(data.inputSummary || data.inputPreview || ''),
            overallStatus: data.overallStatus || 'clean',
            riskLevel,
            riskScore: Number(data.riskScore ?? 0),
            confidence: Number(data.confidence ?? 85),
            findings: Array.isArray(data.findings) ? data.findings : [],
            recommendedActions: Array.isArray(data.recommendedActions)
              ? data.recommendedActions
              : data.recommendation
              ? [String(data.recommendation)]
              : [],
            analysisLimitations: Array.isArray(data.analysisLimitations) ? data.analysisLimitations : [],
            externalVerificationPerformed: Boolean(data.externalVerificationPerformed),
            externalVerificationStatus: String(
              data.externalVerificationStatus || 'Local analysis completed'
            ),
            aiSummary: data.aiSummary ? String(data.aiSummary) : undefined,
            timestamp: extractIsoTimestamp(data),
          };
        });

        setScans(mapped);
        setHistoryLoading(false);
        setHistoryError(null);
      },
      (error) => {
        console.warn('Firestore history listener error:', error.code || error.message);
        setHistoryLoading(false);
        setHistoryError('Unable to load saved scan history from Firestore. Tools still work locally.');
      }
    );

    return () => unsubscribe();
  }, [firebaseUser]);

  const syncStatsSummary = useCallback(
    async (uid: string, updatedList: ScanRecord[]) => {
      try {
        const highRiskCount = updatedList.filter(
          (s) => s.riskLevel === 'High risk' || s.riskLevel === 'Confirmed malicious'
        ).length;
        const suspiciousCount = updatedList.filter((s) => s.riskLevel === 'Suspicious').length;
        const cleanCount = updatedList.filter(
          (s) => s.riskLevel === 'No obvious risk detected' || s.riskLevel === 'Low risk'
        ).length;

        const statsDocRef = doc(db, 'users', uid, 'stats', 'securityScore');
        await setDoc(
          statsDocRef,
          {
            totalScans: updatedList.length,
            highRiskCount,
            suspiciousCount,
            cleanCount,
            lastScanTime: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        console.warn('Non-blocking stats update failed:', err);
      }
    },
    []
  );

  const saveAuditResult = useCallback(
    async (audit: SecurityAuditResult, aiSummary?: string): Promise<ScanRecord> => {
      const localRecord: ScanRecord = {
        id: `local-${Date.now()}`,
        toolId: audit.toolId,
        toolName: audit.toolName,
        inputType: audit.inputType,
        inputSummary: audit.inputSummary,
        overallStatus: audit.overallStatus,
        riskLevel: audit.riskLevel,
        riskScore: audit.riskScore,
        confidence: audit.confidence,
        findings: audit.findings,
        recommendedActions: audit.recommendedActions,
        analysisLimitations: audit.analysisLimitations,
        externalVerificationPerformed: audit.externalVerificationPerformed,
        externalVerificationStatus:
          audit.externalVerificationStatus || 'Local deterministic analysis',
        aiSummary,
        timestamp: audit.timestamp,
      };

      const shouldSave = user?.preferences?.saveHistory !== false;
      if (!firebaseUser || !shouldSave) {
        setScans((prev) => [localRecord, ...prev]);
        return localRecord;
      }

      try {
        const { reportId } = await saveScanToFirestore(firebaseUser.uid, audit, aiSummary);
        const persistedRecord = { ...localRecord, id: reportId };
        await syncStatsSummary(firebaseUser.uid, [persistedRecord, ...scans]);
        return persistedRecord;
      } catch (err) {
        console.warn('Could not persist scan to Firestore; keeping in session state:', err);
        setScans((prev) => [localRecord, ...prev]);
        return localRecord;
      }
    },
    [firebaseUser, scans, syncStatsSummary, user?.preferences?.saveHistory]
  );

  const deleteScan = useCallback(
    async (scanId: string) => {
      if (!firebaseUser || scanId.startsWith('local-')) {
        setScans((prev) => prev.filter((s) => s.id !== scanId));
        return;
      }
      await deleteDoc(doc(db, 'users', firebaseUser.uid, 'history', scanId));
      const remaining = scans.filter((s) => s.id !== scanId);
      await syncStatsSummary(firebaseUser.uid, remaining);
    },
    [firebaseUser, scans, syncStatsSummary]
  );

  const clearScans = useCallback(async () => {
    if (!firebaseUser) {
      setScans([]);
      return;
    }

    const historyColRef = collection(db, 'users', firebaseUser.uid, 'history');
    const snapshot = await getDocs(historyColRef);
    await Promise.all(snapshot.docs.map((docSnap) => deleteDoc(docSnap.ref)));

    await setDoc(
      doc(db, 'users', firebaseUser.uid, 'stats', 'securityScore'),
      {
        totalScans: 0,
        highRiskCount: 0,
        suspiciousCount: 0,
        cleanCount: 0,
        lastScanTime: null,
      },
      { merge: true }
    ).catch(() => undefined);

    setScans([]);
  }, [firebaseUser]);

  // Separate threat inspections from local password hygiene & secret evaluations
  const threatScans = scans.filter(isThreatScan);
  const nonPasswordScans = scans.filter((s) => !isPasswordEvaluationScan(s));

  const riskDistribution: RiskDistribution = {
    cleanOrLow: nonPasswordScans.filter(
      (s) => s.riskLevel === 'No obvious risk detected' || s.riskLevel === 'Low risk'
    ).length,
    suspicious: nonPasswordScans.filter((s) => s.riskLevel === 'Suspicious').length,
    highOrMalicious: nonPasswordScans.filter(
      (s) => s.riskLevel === 'High risk' || s.riskLevel === 'Confirmed malicious'
    ).length,
    inconclusiveOrFailed: nonPasswordScans.filter(
      (s) => s.riskLevel === 'Inconclusive' || s.riskLevel === 'Analysis failed'
    ).length,
  };

  const passwordScans = scans.filter(isPasswordEvaluationScan);
  const weakOrFairCount = passwordScans.filter(isWeakPasswordScan).length;
  const passwordStats: PasswordStats = {
    total: passwordScans.length,
    weakOrFairCount,
    strongCount: Math.max(0, passwordScans.length - weakOrFairCount),
  };

  const secretScans = scans.filter(isSecretExposureScan);
  const exposedCount = secretScans.filter(
    (s) => s.riskLevel === 'High risk' || s.riskLevel === 'Confirmed malicious' || s.riskLevel === 'Suspicious'
  ).length;
  const secretStats: SecretStats = {
    total: secretScans.length,
    exposedCount,
    cleanCount: Math.max(0, secretScans.length - exposedCount),
  };

  const averageRiskScore =
    threatScans.length > 0
      ? Math.round(threatScans.reduce((acc, s) => acc + s.riskScore, 0) / threatScans.length)
      : null;

  return (
    <SecurityContext.Provider
      value={{
        scans,
        historyLoading,
        historyError,
        selectedScanForAi,
        setSelectedScanForAi,
        isAiDrawerOpen,
        setIsAiDrawerOpen,
        assistantMessages,
        setAssistantMessages,
        resetAssistantMessages,
        assistantServiceHealth,
        setAssistantServiceHealth,
        openAiWithScan,
        saveAuditResult,
        deleteScan,
        clearScans,
        totalScans: nonPasswordScans.length,
        threatTotalScans: threatScans.length,
        riskDistribution,
        passwordStats,
        secretStats,
        averageRiskScore,
      }}
    >
      {children}
    </SecurityContext.Provider>
  );
};
