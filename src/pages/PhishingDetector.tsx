import React, { useState, useMemo } from 'react';
import { RefreshCw, ArrowRight, Loader2, MessageSquare, Link as LinkIcon } from 'lucide-react';
import { phishingSamples } from '../data/mockData';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { analyzePhishingMessage } from '../services/securityEngine/phishingAnalyzer';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import type { AiExplanationResult } from '../services/ai/aiTypes';
import type { ScanRecord } from '../firebase/scanService';
import { aiService } from '../services/ai/aiService';
import { SecurityResultCard } from '../components/common/SecurityResultCard';
import { ToolHeader } from '../components/common/ToolHeader';
import { PhishingInvestigationVisual } from '../components/hud/ToolHudVisuals';

const PHISHING_HIGHLIGHT_TERMS =
  /(urgent|immediately|verify your account|suspended|locked|unauthorized|password|otp|pin|bank account|wire transfer|gift card|click here|confirm identity|kindly|fee|parcel|customs|selected for an internship|https?:\/\/[^\s]+)/gi;

function renderHighlightedMessage(text: string): React.ReactNode {
  const parts = text.split(PHISHING_HIGHLIGHT_TERMS);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (PHISHING_HIGHLIGHT_TERMS.test(part)) {
      PHISHING_HIGHLIGHT_TERMS.lastIndex = 0;
      const isUrl = /^https?:\/\//i.test(part);
      return (
        <mark
          key={idx}
          className={`px-1 py-0.5 rounded-sm font-mono text-xs ${isUrl
            ? 'bg-[#D97878]/20 text-[#D97878] border border-[#D97878]/40'
            : 'bg-[#D9B16F]/20 text-[#D9B16F] border border-[#D9B16F]/40'
            }`}
        >
          {part}
        </mark>
      );
    }
    PHISHING_HIGHLIGHT_TERMS.lastIndex = 0;
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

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
      showToast('Input Required', 'Paste a message or select a sample to inspect.', 'warning');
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

  const raw = useMemo(() => (result?.rawDetails || {}) as Record<string, unknown>, [result]);
  const extractedUrls = useMemo(
    () => (Array.isArray(raw.extractedUrls) ? (raw.extractedUrls as string[]) : []),
    [raw]
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6 text-left">
      <ToolHeader
        code="MOD_03 // MESSAGE INVESTIGATION"
        title="Phishing & Scam Detector"
        subtitle="Analyzes SMS messages, emails, internship offers, payment notices, and chat texts for credential lures, coercive urgency, and risky links."
        icon={<MessageSquare className="h-5 w-5" />}
      />

      {/* Signal Category Counters (visible once analyzed) */}
      {result && (
        <div className="cs-panel rounded grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#343840]">
          {[
            { label: 'CREDENTIALS', val: Number(raw.credentialHits ?? 0) },
            { label: 'URGENCY', val: Number(raw.urgencyHits ?? 0) },
            { label: 'FINANCIAL', val: Number(raw.financialHits ?? 0) },
            { label: 'IMPERSONATION', val: Number(raw.impersonationHits ?? 0) },
            { label: 'LINKS FOUND', val: Number(raw.linkCount ?? 0) },
          ].map((stat) => (
            <div key={stat.label} className="p-3.5 text-center">
              <span className="font-mono text-[10px] tracking-[0.14em] text-[#747982] block">
                {stat.label}
              </span>
              <span
                className={`font-display text-xl font-bold mt-0.5 block ${stat.val > 0 ? 'text-[#D9B16F]' : 'text-[#A3A6AD]'
                  }`}
              >
                {stat.val}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Investigation Pane */}
        <div className="lg:col-span-6 space-y-6">
          <form onSubmit={handleSubmit} className="cs-panel rounded p-6 space-y-4">
            <label
              htmlFor="phishing-input"
              className="block font-mono text-xs uppercase tracking-wider text-[#A3A6AD]"
            >
              MESSAGE_BODY // PASTE SUSPECT COMMUNICATION
            </label>

            <textarea
              id="phishing-input"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              rows={7}
              placeholder="Paste email body, SMS, chat message, internship offer, or delivery alert..."
              className="w-full p-4 rounded border border-[#343840] bg-[#101114] text-[#F2F2F3] text-sm leading-relaxed placeholder:text-[#747982]"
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
                className="h-10 px-4 rounded border border-[#343840] bg-[#17191D] text-xs font-medium text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D] flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Reset
              </button>

              <button
                type="submit"
                disabled={isAnalyzing || aiLoading}
                className="h-10 px-5 bg-[#F2F2F3] hover:bg-white disabled:opacity-60 text-[#101114] text-sm font-semibold rounded transition-colors flex items-center gap-2 cursor-pointer"
              >
                {isAnalyzing || aiLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Analyzing...
                  </>
                ) : (
                  <>
                    <span>Investigate Message</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Forensic Phrase Highlighting & Extracted Links Preview */}
          {result && messageText && (
            <div className="cs-panel-deep rounded p-5 space-y-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#A8A0C8] block">
                SIGNAL_HIGHLIGHT // SUSPICIOUS TOKENS &amp; LINKS
              </span>
              <div className="p-3.5 rounded bg-[#101114] border border-[#343840] text-xs sm:text-sm text-[#A3A6AD] leading-relaxed whitespace-pre-wrap break-words max-h-56 overflow-y-auto">
                {renderHighlightedMessage(messageText)}
              </div>

              {extractedUrls.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#747982] flex items-center gap-1.5">
                    <LinkIcon className="h-3 w-3 text-[#D97878]" /> Extracted URLs (Not Opened)
                  </span>
                  {extractedUrls.map((u, idx) => (
                    <p
                      key={idx}
                      className="font-mono text-xs text-[#D97878] bg-[#D97878]/10 border border-[#D97878]/30 px-2.5 py-1.5 rounded break-all"
                    >
                      {u}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Sample Messages */}
          <div className="space-y-2.5">
            <h3 className="font-mono text-xs uppercase tracking-wider text-[#747982]">
              SAMPLE_MESSAGES // TEST SET
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {phishingSamples.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setMessageText(sample.text);
                    void runAnalysis(sample.text);
                  }}
                  className="p-3.5 rounded border border-[#343840] bg-[#17191D] hover:bg-[#24272D] hover:border-[#A8A0C8]/50 text-left transition-colors cursor-pointer space-y-1.5"
                >
                  <span className="inline-block font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-[#101114] text-[#A8A0C8] border border-[#343840]">
                    {sample.source}
                  </span>
                  <p className="text-xs sm:text-sm font-semibold text-[#F2F2F3] truncate">{sample.label}</p>
                  <p className="text-xs text-[#747982] truncate">{sample.text}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Result Panel */}
        <div className="lg:col-span-6 space-y-4">
          {result ? (
            <>
              <PhishingInvestigationVisual
                isEml={Boolean(raw.isEmlFormat)}
                linkCount={extractedUrls.length}
                isAwareness={Boolean(raw.isAwarenessAdvisory)}
                findingCount={result.findings.length}
              />
              <SecurityResultCard
                result={result}
                aiExplanation={aiExplanation}
                aiLoading={aiLoading}
                savedRecord={savedRecord}
              />
            </>
          ) : (
            <div className="cs-panel-deep border-dashed rounded p-12 text-center space-y-3">
              <MessageSquare className="h-8 w-8 text-[#747982] mx-auto" />
              <h3 className="font-display text-base font-semibold text-[#F2F2F3]">
                Investigation Queue Empty
              </h3>
              <p className="text-sm text-[#A3A6AD] max-w-sm mx-auto leading-relaxed">
                Paste suspicious correspondence to highlight social-engineering phrases, extract embedded links, and compute an explainable risk verdict.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PhishingDetector;
