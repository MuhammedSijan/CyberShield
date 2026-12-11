import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Trash2, MessageSquare, Globe, Key, QrCode, Award, Shield, 
  RotateCw, Sparkles, ShieldAlert, Download, CheckCircle2,
  FileText, ChevronRight, AlertTriangle, ArrowRight
} from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import type { ScanItem } from '../context/SecurityContext';
import { generatePDFReport } from '../utils/pdfReport';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import { generateLocalSecurityAdvisory } from '../services/securityEngine/advisoryEngine';

export const Dashboard: React.FC = () => {
  const { scans, clearScans, getSafetyScore } = useSecurity();
  const { user, guestMode, sessionStartTime } = useAuth();
  const { showToast } = useToast();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const safetyScore = getSafetyScore();

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  };

  const userName = guestMode ? 'Guest' : (user?.firstName || 'User');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  // Compute local security advisory directly from real scan state
  const advisoryBrief = generateLocalSecurityAdvisory(scans, safetyScore);

  const getToolIcon = (type: ScanItem['type']) => {
    switch (type) {
      case 'phishing':
        return <MessageSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
      case 'url':
        return <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400" />;
      case 'password':
        return <Key className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
      case 'qr':
        return <QrCode className="h-4 w-4 text-violet-600 dark:text-violet-400" />;
      case 'file':
        return <FileText className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />;
      default:
        return <Award className="h-4 w-4 text-rose-600 dark:text-rose-400" />;
    }
  };

  const getRiskBadge = (level: ScanItem['riskLevel']) => {
    switch (level) {
      case 'Danger':
        return 'text-rose-700 dark:text-[#F87171] bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60';
      case 'Suspicious':
        return 'text-amber-700 dark:text-[#FBBF24] bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60';
      default:
        return 'text-emerald-700 dark:text-[#34D399] bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60';
    }
  };

  // Metrics calculations from authentic state
  const totalChecks = scans.length;
  const safeScans = scans.filter((s) => s.riskLevel === 'Safe').length;
  const suspiciousScans = scans.filter((s) => s.riskLevel === 'Suspicious').length;
  const dangerousScans = scans.filter((s) => s.riskLevel === 'Danger').length;

  const toolCounts: Record<string, number> = {};
  scans.forEach(scan => {
    toolCounts[scan.type] = (toolCounts[scan.type] || 0) + 1;
  });

  let mostUsedType = 'None';
  let maxCount = 0;
  Object.entries(toolCounts).forEach(([type, count]) => {
    if (count > maxCount) {
      maxCount = count;
      mostUsedType = type;
    }
  });

  const toolNameMap: Record<string, string> = {
    'url': 'URL Safety Analyzer',
    'phishing': 'Phishing Detector',
    'password': 'Password Checker',
    'qr': 'QR Code Scanner',
    'file': 'File Safety Analyzer',
    'quiz': 'Cyber Hygiene Quiz',
    'generator': 'Password Generator'
  };
  const mostUsedToolName = totalChecks > 0 ? (toolNameMap[mostUsedType] || mostUsedType) : 'None';

  const lastScanTime = scans.length > 0 
    ? new Date(scans[0].timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) 
    : 'None recorded';

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 300));
      showToast('Reports Synced', 'Real-time security metrics are synchronized.', 'success');
    } catch {
      showToast('Sync Error', 'Failed to synchronize.', 'danger');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleClearReport = async () => {
    if (window.confirm("Are you sure you want to permanently clear your scan history for this session?")) {
      try {
        await clearScans();
        showToast('Report Cleared', 'All diagnostic logs have been cleared.', 'info');
      } catch {
        showToast('Clear Failed', 'Failed to delete scans history.', 'danger');
      }
    }
  };

  let grade = 'A+';
  let gradeColor = 'text-emerald-600 dark:text-[#34D399]';
  if (totalChecks === 0) {
    grade = 'Pending';
    gradeColor = 'text-slate-500 dark:text-[#A7B3C8]';
  } else if (safetyScore < 40) {
    grade = 'Critical (D)';
    gradeColor = 'text-rose-600 dark:text-[#F87171]';
  } else if (safetyScore < 70) {
    grade = 'Caution (C)';
    gradeColor = 'text-amber-600 dark:text-[#FBBF24]';
  } else if (safetyScore < 90) {
    grade = 'Sentinel (B)';
    gradeColor = 'text-blue-600 dark:text-[#76B4FF]';
  }

  return (
    <div className="space-y-8 py-4 text-left max-w-7xl mx-auto">
      {/* 1. PERSONALIZED SESSION GREETING & DASHBOARD HEADER */}
      <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] rounded-2xl p-6 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-blue-700 dark:text-blue-300 text-xs font-semibold">
            <Shield className="h-3.5 w-3.5" />
            <span>Real-Time Security Posture</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FC] tracking-tight">
            {getGreeting()}, {userName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-[#A7B3C8]">
            {totalChecks > 0 
              ? `You have completed ${totalChecks} local security audit${totalChecks === 1 ? '' : 's'} in this session.` 
              : 'Zero active scans recorded. Execute diagnostic checks in the Security Hub to establish your posture baseline.'}
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="px-3.5 py-2 bg-white dark:bg-[#172238] border border-slate-200 dark:border-[#27354D] hover:bg-slate-50 dark:hover:bg-[#172238]/80 text-slate-700 dark:text-[#F5F7FC] text-xs font-semibold rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing...' : 'Sync Data'}</span>
          </button>

          <button
            onClick={() => generatePDFReport(scans, safetyScore, sessionStartTime ? Date.now() - sessionStartTime : 0, user)}
            disabled={totalChecks === 0}
            className="px-4 py-2 bg-primary hover:bg-primary-hover disabled:bg-slate-200 dark:disabled:bg-[#172238] disabled:text-slate-400 text-white text-xs font-semibold rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Audit PDF</span>
          </button>

          {totalChecks > 0 && (
            <button
              onClick={handleClearReport}
              className="px-3 py-2 border border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 dark:text-[#F87171] text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. SECURITY POSTURE BRIEF */}
      <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-[#172238]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
              Security Advisory Brief
            </h2>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-[#A7B3C8]">
            Derived from active scans
          </span>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-[#F5F7FC] leading-relaxed">
              {advisoryBrief.summary}
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A7B3C8] leading-relaxed max-w-4xl">
              {advisoryBrief.explanation}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {/* Vulnerabilities / Attention Areas */}
            <div className="p-4 bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 rounded-xl space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-[#F87171] flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-rose-500" /> Focus Threat Areas
              </span>
              <div className="flex flex-col gap-1.5">
                {advisoryBrief.vulnerabilities.map((ind, idx) => (
                  <div key={idx} className="text-xs text-slate-700 dark:text-[#A7B3C8] flex items-start gap-1.5">
                    <span className="text-rose-500 font-bold">•</span>
                    <span>{ind}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recommendations */}
            <div className="p-4 bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 rounded-xl space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-[#34D399] flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Actionable Mitigations
              </span>
              <div className="flex flex-col gap-1.5">
                {advisoryBrief.recommendedActions.map((rec, idx) => (
                  <div key={idx} className="text-xs text-slate-700 dark:text-[#A7B3C8] flex items-start gap-1.5">
                    <span className="text-emerald-600 dark:text-[#34D399] font-bold">✓</span>
                    <span>{rec}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. CORE DASHBOARD OVERVIEW GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* CARD 1: CYBER SAFETY SCORE */}
        <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-6">
          <div className="space-y-1">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F5F7FC]">Security Score</h3>
            <p className="text-xs text-slate-500 dark:text-[#A7B3C8]">
              Calculated index based on completed threat inspections.
            </p>
          </div>
          
          <div className="flex flex-col items-center justify-center py-2">
            <div className="relative h-36 w-36 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle 
                  cx="50" cy="50" r="40" 
                  className="stroke-slate-100 dark:stroke-[#172238]" 
                  strokeWidth="8" fill="transparent" 
                />
                <circle 
                  cx="50" cy="50" r="40" 
                  className={totalChecks === 0 ? "stroke-slate-300 dark:stroke-slate-700" : "stroke-primary"} 
                  strokeWidth="8" fill="transparent"
                  strokeDasharray="251.2"
                  style={{
                    strokeDashoffset: totalChecks === 0 ? 251.2 : 251.2 - (251.2 * safetyScore) / 100,
                    strokeLinecap: 'round',
                    transition: 'stroke-dashoffset 0.8s ease-out'
                  }}
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FC]">
                  {totalChecks === 0 ? '--' : `${safetyScore}%`}
                </span>
                <span className={`text-[11px] font-bold uppercase tracking-wider ${gradeColor}`}>
                  {grade}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-[#172238]">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-slate-500 dark:text-[#A7B3C8]">Calculated Standing</span>
              <span className="text-slate-900 dark:text-[#F5F7FC] font-bold">
                {totalChecks === 0 ? 'Pending initial audits' : `${safetyScore}/100`}
              </span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-[#172238] h-2 rounded-full overflow-hidden">
              <div 
                className="bg-primary h-full rounded-full transition-all duration-500" 
                style={{ width: totalChecks === 0 ? '0%' : `${safetyScore}%` }}
              />
            </div>
          </div>
        </div>

        {/* CARD 2: ACTIVITY SUMMARY (ACCURATE APPLICATION STATE) */}
        <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="space-y-4">
            <div className="space-y-1">
              <h3 className="font-bold text-base text-slate-900 dark:text-[#F5F7FC]">Activity Breakdown</h3>
              <p className="text-xs text-slate-500 dark:text-[#A7B3C8]">Authentic counts for active session.</p>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div className="p-3.5 bg-slate-50 dark:bg-[#172238]/60 rounded-xl border border-slate-100 dark:border-[#27354D] space-y-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-[#A7B3C8] block">Total Audits</span>
                <p className="text-lg font-bold text-slate-900 dark:text-[#F5F7FC]">{totalChecks}</p>
              </div>

              <div className="p-3.5 bg-slate-50 dark:bg-[#172238]/60 rounded-xl border border-slate-100 dark:border-[#27354D] space-y-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-[#A7B3C8] block">Safe / Clean</span>
                <p className="text-lg font-bold text-emerald-600 dark:text-[#34D399]">{safeScans}</p>
              </div>

              <div className="p-3.5 bg-slate-50 dark:bg-[#172238]/60 rounded-xl border border-slate-100 dark:border-[#27354D] space-y-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-[#A7B3C8] block">Suspicious / Caution</span>
                <p className="text-lg font-bold text-amber-600 dark:text-[#FBBF24]">{suspiciousScans}</p>
              </div>

              <div className="p-3.5 bg-slate-50 dark:bg-[#172238]/60 rounded-xl border border-slate-100 dark:border-[#27354D] space-y-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-[#A7B3C8] block">High Risk / Danger</span>
                <p className="text-lg font-bold text-rose-600 dark:text-[#F87171]">{dangerousScans}</p>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#172238] flex flex-col gap-1.5 text-[11px] text-slate-500 dark:text-[#A7B3C8]">
            <div className="flex justify-between">
              <span>Most Frequently Used Tool:</span>
              <span className="font-semibold text-slate-800 dark:text-[#F5F7FC]">{mostUsedToolName}</span>
            </div>
            <div className="flex justify-between">
              <span>Latest Scan Timestamp:</span>
              <span className="font-medium text-slate-700 dark:text-[#A7B3C8]">{lastScanTime}</span>
            </div>
          </div>
        </div>

        {/* CARD 3: RECENT AUDITS LIST (GENUINE LOGS ONLY) */}
        <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-[#F5F7FC]">Recent Audits</h3>
              <span className="text-[11px] font-mono text-slate-400">{totalChecks} logged</span>
            </div>

            {totalChecks > 0 ? (
              <div className="space-y-2.5 overflow-y-auto max-h-[220px] pr-1">
                {scans.slice(0, 10).map((scan) => (
                  <div key={scan.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#172238]/50 border border-slate-100 dark:border-[#27354D] flex justify-between items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {getToolIcon(scan.type)}
                        <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F7FC] truncate">
                          {scan.target}
                        </p>
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-[#A7B3C8] block pl-6 mt-0.5">
                        {scan.type.toUpperCase()} • {scan.result}
                      </span>
                    </div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${getRiskBadge(scan.riskLevel)}`}>
                      {scan.riskLevel}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 px-4 bg-slate-50/50 dark:bg-[#172238]/30 rounded-xl border border-dashed border-slate-200 dark:border-[#27354D] text-center space-y-2">
                <Shield className="h-6 w-6 text-slate-400 mx-auto" />
                <p className="text-xs font-semibold text-slate-700 dark:text-[#F5F7FC]">
                  No scan logs recorded yet
                </p>
                <p className="text-[11px] text-slate-500 dark:text-[#A7B3C8] max-w-xs mx-auto leading-relaxed">
                  Your inspect history and risk flags will be logged here as you analyze links, files, and messages.
                </p>
              </div>
            )}
          </div>

          <Link
            to="/hub"
            className="mt-4 w-full py-2.5 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-xl text-center block transition-all shadow-xs"
          >
            Launch a Security Check
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
