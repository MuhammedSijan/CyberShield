import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Globe, RefreshCw, ArrowRight
} from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { StepProgressScanner } from '../components/common/StepProgressScanner';
import { analyzeUrlSafety } from '../services/securityEngine/urlAnalyzer';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import { SecurityResultCard } from '../components/common/SecurityResultCard';

export const UrlAnalyzer: React.FC = () => {
  const [urlInput, setUrlInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [tempUrlEval, setTempUrlEval] = useState<{ url: string; isAuto: boolean; result: SecurityAuditResult } | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [result, setResult] = useState<SecurityAuditResult | null>(null);
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const { addScan } = useSecurity();

  const handleSampleClick = (url: string) => {
    setUrlInput(url);
    setResult(null);
    setShowResults(false);
  };

  const executeAnalysis = (url: string, isAuto = false) => {
    setIsLoading(true);
    setResult(null);
    setShowResults(false);

    try {
      // Execute standardized evidence-based URL analysis
      const auditResult = analyzeUrlSafety(url);
      setTempUrlEval({ url, isAuto, result: auditResult });
    } catch (err: any) {
      console.error("URL scan failed:", err);
      showToast('Scan Error', err.message || 'Could not complete security inspection.', 'danger');
      setIsLoading(false);
    }
  };

  const handleScanComplete = () => {
    if (!tempUrlEval) return;
    const { url, isAuto, result: auditResult } = tempUrlEval;

    setResult(auditResult);
    setIsLoading(false);
    setShowResults(true);

    const cleanTarget = url.length > 35 ? `${url.substring(0, 35)}...` : url;
    
    // Map unified risk level to context risk level
    let contextRiskLevel: 'Safe' | 'Suspicious' | 'Danger' = 'Safe';
    if (auditResult.riskLevel === 'High risk' || auditResult.riskLevel === 'Confirmed malicious') {
      contextRiskLevel = 'Danger';
    } else if (auditResult.riskLevel === 'Suspicious') {
      contextRiskLevel = 'Suspicious';
    }

    addScan(
      'url',
      cleanTarget,
      `${auditResult.riskLevel} (${auditResult.riskScore}/100)`,
      auditResult.riskScore,
      contextRiskLevel
    );

    if (!isAuto) {
      showToast('Analysis Completed', 'URL structure and security indicators verified.', 'success');
    }
  };

  const handleAnalyze = () => {
    if (!urlInput.trim()) {
      showToast('Input Required', 'Please enter a URL to analyze.', 'warning');
      return;
    }
    executeAnalysis(urlInput);
  };

  useEffect(() => {
    setShowResults(false);
  }, [urlInput]);

  useEffect(() => {
    const queryUrl = searchParams.get('url');
    if (queryUrl) {
      setUrlInput(queryUrl);
      executeAnalysis(queryUrl, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const samples = [
    { label: 'Official Search Engine (Safe)', url: 'https://google.com' },
    { label: 'Deceptive Subdomain Phish', url: 'https://paypal.com.account-update.verify-system.net' },
    { label: 'Homoglyph Brand Lookalike', url: 'https://paypaI-security.com/login' },
    { label: 'Direct IP Address Host', url: 'http://192.168.1.154/admin' },
    { label: 'Embedded Credentials Attack', url: 'http://user:secretpass@secure-portal.com' },
    { label: 'Legitimate Multi-word Domain', url: 'https://learn.microsoft.com/docs' }
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-8 py-4 text-left">
      {/* HEADER */}
      <div className="border-b border-slate-200 dark:border-[#27354D] pb-6 space-y-1.5">
        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-blue-700 dark:text-blue-300 text-xs font-semibold">
          <Globe className="h-3.5 w-3.5" />
          <span>Web Safety Inspector</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FC] tracking-tight">
          URL Safety Analyzer
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#A7B3C8] max-w-2xl leading-relaxed">
          Inspect hyperlink destinations client-side for SSL validity, homoglyph lookalikes, raw IP hosts, embedded credentials, and deceptive subdomain structures.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* INPUT & SAMPLES (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FC]">
              Target Web Address
            </h2>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAnalyze()}
                placeholder="Enter URL to analyze (e.g., https://example.com)..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#27354D] bg-white dark:bg-[#172238] text-slate-900 dark:text-[#F5F7FC] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all placeholder-slate-400 dark:placeholder-slate-500"
              />
              <button
                onClick={handleAnalyze}
                disabled={isLoading}
                className="px-6 py-2.5 bg-primary hover:bg-primary-hover disabled:bg-primary/50 text-white text-xs font-semibold rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                {isLoading ? 'Scanning...' : 'Scan URL'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex justify-between items-center pt-1 text-xs text-slate-500 dark:text-[#A7B3C8]">
              <span>RFC 3986 parser & homoglyph heuristics</span>
              {urlInput && (
                <button
                  onClick={() => {
                    setUrlInput('');
                    setResult(null);
                    setShowResults(false);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" /> Clear input
                </button>
              )}
            </div>
          </div>

          {/* SAMPLES SECTION */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#A7B3C8]">
              Interactive Test Domains
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {samples.map((sample, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSampleClick(sample.url)}
                  className="p-3 rounded-xl border bg-white dark:bg-[#111A2E] hover:bg-slate-50 dark:hover:bg-[#172238] text-left border-slate-200 dark:border-[#27354D] transition-all group shadow-xs cursor-pointer"
                >
                  <p className="text-[11px] font-semibold text-slate-900 dark:text-[#F5F7FC] group-hover:text-primary transition-colors">
                    {sample.label}
                  </p>
                  <span className="font-mono text-[10px] text-slate-500 dark:text-[#A7B3C8] truncate block mt-0.5">
                    {sample.url}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* RESULTS PANEL (5 cols) */}
        <div className="lg:col-span-5">
          <AnimatePresence mode="wait">
            {isLoading && (
              <StepProgressScanner onComplete={handleScanComplete} />
            )}

            {!isLoading && !showResults && (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="bg-white dark:bg-[#111A2E] border border-dashed border-slate-200 dark:border-[#27354D] rounded-2xl p-8 text-center space-y-3 py-16"
              >
                <div className="p-3.5 bg-slate-100 dark:bg-[#172238] rounded-full w-fit mx-auto text-slate-400">
                  <Globe className="h-7 w-7" />
                </div>
                <h3 className="font-bold text-sm text-slate-800 dark:text-[#F5F7FC]">
                  Ready for Inspection
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#A7B3C8] max-w-xs mx-auto leading-relaxed">
                  Enter any web address or select a test domain to initiate deterministic client-side analysis.
                </p>
              </motion.div>
            )}

            {!isLoading && showResults && result && (
              <motion.div
                key="results"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <SecurityResultCard result={result} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default UrlAnalyzer;
