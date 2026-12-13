import React, { useState } from 'react';
import { RefreshCw, ArrowRight, Loader2 } from 'lucide-react';
import { phishingSamples } from '../data/mockData';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { analyzePhishingMessage } from '../services/securityEngine/phishingAnalyzer';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import type { AiExplanationResult } from '../services/ai/aiTypes';
import type { ScanRecord } from '../firebase/scanService';
import { aiService } from '../services/ai/aiService';
import { SecurityResultCard } from '../components/common/SecurityResultCard';
import { PhishingIllustration } from '../components/illustrations/CyberIllustrations';

export const PhishingDetector: React.FC = () => {
  const [messageText, setMessageText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [result, setResult] = useState<SecurityAuditResult | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiExplanationResult | null>(null);
  const [savedRecord, setSavedRecord] = useState<ScanRecord | null>(null);

  const { showToast } = useToast();
  const { saveAuditResult, setSelectedScanForAi } = useSecurity();

  const runAnalysis = async (textToAnalyze: string) => {
    if (!textToAnalyze.trim()) {
      showToast('Input Required', 'Paste a message or select a test sample to inspect.', 'warning');
      return;
    }

    setIsAnalyzing(true);
    setAiLoading(true);
    setAiExplanation(null);
    setSavedRecord(null);

    const localAudit = analyzePhishingMessage(textToAnalyze);
    setResult(localAudit);
    setIsAnalyzing(false);

    if (localAudit.overallStatus === 'failed') {
      setAiLoading(false);
      return;
    }

    const explanation = await aiService.explainPhishingAudit(textToAnalyze, localAudit);
    setAiExplanation(explanation);
    setAiLoading(false);

    const saved = await saveAuditResult(localAudit, explanation.summary);
    setSavedRecord(saved);
    setSelectedScanForAi(saved);

    showToast('Message Analyzed', `Assessment: ${localAudit.riskLevel}`, 'success');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis(messageText);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 text-left">
      <div className="cs-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="p-3 rounded-2xl bg-cs-lavender border border-cs-border w-fit shrink-0">
          <PhishingIllustration className="w-14 h-14" />
        </div>
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-cs-coral">
            Social Engineering Inspection
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-cs-ink tracking-tight">
            Phishing &amp; Scam Detector
          </h2>
          <p className="text-xs sm:text-sm text-cs-inkMuted max-w-2xl">
            Inspect SMS alerts, emails, chat messages, internship offers, payment notifications, and delivery notices for credential harvesting, urgency coercion, and risky embedded links.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-6">
          <form onSubmit={handleSubmit} className="cs-card rounded-3xl p-6 space-y-4">
            <label htmlFor="phishing-input" className="block text-sm font-bold text-cs-ink">
              Message Content
            </label>

            <textarea
              id="phishing-input"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              rows={8}
              placeholder="Paste email body, SMS, chat message, internship offer, or delivery alert..."
              className="w-full p-3.5 rounded-2xl border border-cs-border bg-cs-bg text-cs-ink text-xs sm:text-sm leading-relaxed"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setMessageText('');
                  setResult(null);
                  setAiExplanation(null);
                  setSavedRecord(null);
                }}
                className="px-3.5 py-2 rounded-xl border border-cs-border text-xs font-bold text-cs-inkMuted hover:bg-cs-surfaceAlt flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Reset
              </button>

              <button
                type="submit"
                disabled={isAnalyzing || aiLoading}
                className="px-5 py-2.5 bg-cs-cobalt hover:bg-cs-cobaltHover disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors shadow-cs-tactile flex items-center gap-1.5 cursor-pointer"
              >
                {isAnalyzing || aiLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Analyzing...
                  </>
                ) : (
                  <>
                    <span>Analyze Message</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cs-inkMuted">
              Sample Messages
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {phishingSamples.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setMessageText(sample.text);
                    void runAnalysis(sample.text);
                  }}
                  className="p-3.5 rounded-2xl border border-cs-border bg-cs-surface hover:border-cs-cobalt/40 hover:bg-cs-lavender/35 text-left transition-colors cursor-pointer space-y-1.5"
                >
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-cs-lavender text-cs-cobalt">
                    {sample.source}
                  </span>
                  <p className="text-xs font-bold text-cs-ink truncate">{sample.label}</p>
                  <p className="text-[11px] text-cs-inkMuted truncate">{sample.text}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          {result ? (
            <SecurityResultCard
              result={result}
              aiExplanation={aiExplanation}
              aiLoading={aiLoading}
              savedRecord={savedRecord}
            />
          ) : (
            <div className="cs-card border-dashed rounded-3xl p-10 text-center space-y-3">
              <PhishingIllustration className="w-14 h-14 mx-auto" />
              <h3 className="font-display text-sm font-bold text-cs-ink">Awaiting Message Input</h3>
              <p className="text-xs text-cs-inkMuted max-w-sm mx-auto leading-relaxed">
                Paste suspicious text to inspect credential lures, coercive urgency, payment scams, and embedded links.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PhishingDetector;
