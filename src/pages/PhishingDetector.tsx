import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare, RefreshCw, ArrowRight
} from 'lucide-react';
import { phishingSamples } from '../data/mockData';
import type { PhishingMockSample } from '../data/mockData';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { StepProgressScanner } from '../components/common/StepProgressScanner';
import { analyzePhishingMessage } from '../services/securityEngine/phishingAnalyzer';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import { SecurityResultCard } from '../components/common/SecurityResultCard';

export const PhishingDetector: React.FC = () => {
  const [messageText, setMessageText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [tempMessageEval, setTempMessageEval] = useState<{ result: SecurityAuditResult; text: string } | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [result, setResult] = useState<SecurityAuditResult | null>(null);
  const { showToast } = useToast();
  const { addScan } = useSecurity();

  const handleSampleClick = (sample: PhishingMockSample) => {
    setMessageText(sample.text);
    setResult(null);
    setShowResults(false);
  };

  const handleAnalyze = () => {
    if (!messageText.trim()) {
      showToast('Input Required', 'Please enter a message or select a test sample to analyze.', 'warning');
      return;
    }

    setIsLoading(true);
    setResult(null);
    setShowResults(false);

    try {
      const auditResult = analyzePhishingMessage(messageText);
      setTempMessageEval({ result: auditResult, text: messageText });
    } catch (err: any) {
      console.error("Phishing check failed:", err);
      showToast('Scan Error', err.message || 'Could not complete security inspection.', 'danger');
      setIsLoading(false);
    }
  };

  const handleScanComplete = () => {
    if (!tempMessageEval) return;
    const { result: auditResult, text: textVal } = tempMessageEval;

    setResult(auditResult);
    setIsLoading(false);
    setShowResults(true);

    const cleanTarget = textVal.length > 30 ? `${textVal.substring(0, 30)}...` : textVal;

    let contextRiskLevel: 'Safe' | 'Suspicious' | 'Danger' = 'Safe';
    if (auditResult.riskLevel === 'High risk' || auditResult.riskLevel === 'Confirmed malicious') {
      contextRiskLevel = 'Danger';
    } else if (auditResult.riskLevel === 'Suspicious') {
      contextRiskLevel = 'Suspicious';
    }

    addScan(
      'phishing',
      cleanTarget,
      `${auditResult.riskLevel} (${auditResult.riskScore}/100)`,
      auditResult.riskScore,
      contextRiskLevel
    );
    showToast('Analysis Completed', 'Message content analyzed with evidence-based rules.', 'success');
  };

  useEffect(() => {
    setShowResults(false);
  }, [messageText]);

  return (
    <div className="max-w-5xl mx-auto space-y-8 py-4 text-left">
      {/* HEADER */}
      <div className="border-b border-slate-200 dark:border-[#27354D] pb-6 space-y-1.5">
        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          <MessageSquare className="h-3.5 w-3.5" />
          <span>Message Safety Classifier</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FC] tracking-tight">
          Phishing & Message Detector
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#A7B3C8] max-w-2xl leading-relaxed">
          Inspect email headers, SMS text alerts, or social direct messages for social engineering indicators, artificial urgency, credential harvesting, and fraudulent links.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* INPUT & SAMPLES (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FC]">
              Message Payload Text
            </h2>

            <textarea
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Paste email headers, SMS text, or chat message body here..."
              rows={7}
              className="w-full p-4 rounded-xl border border-slate-300 dark:border-[#27354D] bg-white dark:bg-[#172238] text-slate-900 dark:text-[#F5F7FC] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none placeholder-slate-400 dark:placeholder-slate-500 leading-relaxed font-sans"
            />

            <div className="flex flex-wrap gap-2 justify-between items-center pt-1">
              <button
                onClick={() => {
                  setMessageText('');
                  setResult(null);
                  setShowResults(false);
                }}
                className="px-3.5 py-2 border border-slate-200 dark:border-[#27354D] hover:bg-slate-50 dark:hover:bg-[#172238] text-slate-600 dark:text-[#A7B3C8] text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Reset Input
              </button>

              <button
                onClick={handleAnalyze}
                disabled={isLoading}
                className="px-6 py-2.5 bg-primary hover:bg-primary-hover disabled:bg-primary/50 text-white text-xs font-semibold rounded-xl transition-all shadow-xs flex items-center gap-2 cursor-pointer"
              >
                {isLoading ? 'Scanning...' : 'Analyze Message'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* SAMPLES SECTION */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#A7B3C8]">
              Interactive Test Samples
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {phishingSamples.map((sample) => (
                <button
                  key={sample.id}
                  onClick={() => handleSampleClick(sample)}
                  className="p-4 rounded-xl border bg-white dark:bg-[#111A2E] hover:bg-slate-50 dark:hover:bg-[#172238] text-left flex flex-col justify-between border-slate-200 dark:border-[#27354D] transition-all group shadow-xs min-h-[110px] cursor-pointer"
                >
                  <div className="w-full">
                    <span className="text-[10px] uppercase font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
                      {sample.source}
                    </span>
                    <h4 className="font-bold text-xs text-slate-900 dark:text-[#F5F7FC] mt-2 truncate w-full group-hover:text-primary transition-colors">
                      {sample.label}
                    </h4>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-[#A7B3C8] truncate w-full mt-2">
                    {sample.text}
                  </p>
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
                  <MessageSquare className="h-7 w-7" />
                </div>
                <h3 className="font-bold text-sm text-slate-800 dark:text-[#F5F7FC]">
                  Awaiting Input
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#A7B3C8] max-w-xs mx-auto leading-relaxed">
                  Paste a suspect message or select a sample to inspect for coercion patterns and spoofed links.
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

export default PhishingDetector;
