import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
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
import {
  ExternalProcessingConsent,
  type ConsentStatus,
} from '../components/common/ExternalProcessingConsent';
import { ToolHeader } from '../components/common/ToolHeader';
import { PhishingInvestigationVisual } from '../components/hud/ToolHudVisuals';
import { extractPhishingCounters } from '../services/securityEngine/resultAdapters';
import { redactSensitiveMessageContent } from '../services/ai/privacySanitizer';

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
  const [senderDomainInput, setSenderDomainInput] = useState('');
  const [attachmentHashInput, setAttachmentHashInput] = useState('');
  const [analyzedText, setAnalyzedText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [consentStatus, setConsentStatus] = useState<ConsentStatus>('idle');
  const [consentError, setConsentError] = useState<string | null>(null);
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
    setAnalyzedText(textToAnalyze);
    setConsentStatus('idle');
    setConsentError(null);
    setAiExplanation(null);
    setSavedRecord(null);

    const localAudit = analyzePhishingMessage(textToAnalyze);
    setResult(localAudit);
    setIsAnalyzing(false);

    if (localAudit.overallStatus === 'failed') {
      return;
    }

    const saved = await saveAuditResult(
      localAudit,
      `${localAudit.riskLevel} (${localAudit.riskScore}/100)`
    );
    setSavedRecord(saved);
    setSelectedScanForAi(saved);

    showToast(
      'Local Message Audit Complete',
      `Assessment: ${localAudit.riskLevel}. External AI explanation requires explicit consent.`,
      'success'
    );
  };

  const handleAuthorizeAiExplanation = async () => {
    if (!result || !analyzedText) return;
    setConsentStatus('loading');
    setConsentError(null);
    try {
      const cleanHash = attachmentHashInput.trim();
      const validHashes = /^[a-fA-F0-9]{64}$/.test(cleanHash) ? [cleanHash] : [];
      const cleanDomain = senderDomainInput.trim();
      const hasUnifiedArtifacts = extractedUrls.length > 0 || validHashes.length > 0 || Boolean(cleanDomain);

      if (hasUnifiedArtifacts) {
        const { audit: unifiedAudit, aiExplanation: explanation } =
          await aiService.runUnifiedThreatInvestigation(
            {
              rawMessageText: analyzedText,
              senderDomain: cleanDomain || undefined,
              extractedUrls,
              attachmentHashes: validHashes,
            },
            result
          );
        setResult(unifiedAudit);
        setAiExplanation(explanation);
        setConsentStatus('completed');

        const saved = await saveAuditResult(unifiedAudit, explanation.summary);
        setSavedRecord(saved);
        setSelectedScanForAi(saved);
      } else {
        const explanation = await aiService.explainPhishingAudit(analyzedText, result);
        setAiExplanation(explanation);
        setConsentStatus('completed');

        const saved = await saveAuditResult(result, explanation.summary);
        setSavedRecord(saved);
        setSelectedScanForAi(saved);
      }
    } catch (err: unknown) {
      setConsentStatus('error');
      setConsentError(err instanceof Error ? err.message : 'Unable to generate ShieldAI explanation.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis(messageText);
  };

  const counters = useMemo(() => extractPhishingCounters(result), [result]);
  const extractedUrls = counters.extractedUrls;
  const redactionPreview = useMemo(
    () => redactSensitiveMessageContent(analyzedText || messageText),
    [analyzedText, messageText]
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
            { label: 'CREDENTIALS', val: counters.credentials },
            { label: 'URGENCY', val: counters.urgency },
            { label: 'FINANCIAL', val: counters.financial },
            { label: 'IMPERSONATION', val: counters.impersonation },
            { label: 'LINKS FOUND', val: counters.linkCount },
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

            {/* Optional Unified Investigation Artifacts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <label htmlFor="unified-sender-domain" className="block font-mono text-[10px] uppercase tracking-wider text-[#747982]">
                  OPTIONAL SENDER DOMAIN (MX / RDAP)
                </label>
                <input
                  id="unified-sender-domain"
                  type="text"
                  value={senderDomainInput}
                  onChange={(e) => setSenderDomainInput(e.target.value)}
                  placeholder="e.g. notices-portal.example"
                  className="w-full h-9 px-3 rounded border border-[#343840] bg-[#101114] text-xs font-mono text-[#F2F2F3] placeholder:text-[#747982]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="unified-attachment-hash" className="block font-mono text-[10px] uppercase tracking-wider text-[#747982]">
                  OPTIONAL ATTACHMENT SHA-256
                </label>
                <input
                  id="unified-attachment-hash"
                  type="text"
                  value={attachmentHashInput}
                  onChange={(e) => setAttachmentHashInput(e.target.value)}
                  placeholder="64-char hex digest (never raw file)"
                  className="w-full h-9 px-3 rounded border border-[#343840] bg-[#101114] text-xs font-mono text-[#F2F2F3] placeholder:text-[#747982]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setMessageText('');
                  setSenderDomainInput('');
                  setAttachmentHashInput('');
                  setAnalyzedText('');
                  setResult(null);
                  setConsentStatus('idle');
                  setConsentError(null);
                  setAiExplanation(null);
                  setSavedRecord(null);
                }}
                className="h-10 px-4 rounded border border-[#343840] bg-[#17191D] text-xs font-medium text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D] flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Reset
              </button>

              <button
                type="submit"
                disabled={isAnalyzing || consentStatus === 'loading'}
                className="h-10 px-5 bg-[#F2F2F3] hover:bg-white disabled:opacity-60 text-[#101114] text-sm font-semibold rounded transition-colors flex items-center gap-2 cursor-pointer"
              >
                {isAnalyzing || consentStatus === 'loading' ? (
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
                <div className="space-y-2 pt-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#747982] flex items-center gap-1.5">
                    <LinkIcon className="h-3 w-3 text-[#D97878]" /> Extracted URLs (Not Opened)
                  </span>
                  {extractedUrls.map((u, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 bg-[#D97878]/10 border border-[#D97878]/30 px-2.5 py-1.5 rounded"
                    >
                      <span className="font-mono text-xs text-[#D97878] break-all">{u}</span>
                      <Link
                        to={`/url-analyzer?url=${encodeURIComponent(u)}`}
                        className="shrink-0 font-mono text-[10px] uppercase px-2 py-1 rounded bg-[#101114] border border-[#343840] text-[#F2F2F3] hover:border-[#A8A0C8] inline-flex items-center gap-1"
                      >
                        Inspect URL <ArrowRight className="h-2.5 w-2.5" />
                      </Link>
                    </div>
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
              <ExternalProcessingConsent
                title="Request ShieldAI Phishing Explanation (Redacted Excerpt)"
                description="Private emails, SMS messages, and headers remain local unless you explicitly authorize sending a redacted excerpt to Gemini."
                recipientLabel="ShieldAI / Gemini via Cloud Function"
                transmittedItems={[
                  redactionPreview.redactionCount > 0
                    ? `Automatically masked ${redactionPreview.redactionCount} sensitive items (${redactionPreview.categoriesRedacted.join(', ')})`
                    : 'No email/phone/OTP patterns matched, excerpt clipped safely',
                  `Deterministic local score (${result.riskScore}/100) and matched rule titles`,
                ]}
                sanitizedPreview={redactionPreview.redactedText}
                caveatNote="Never share private passwords or OTPs with external services. Deterministic local verdict does not change."
                status={consentStatus}
                primaryActionLabel="Ask ShieldAI (Redacted)"
                requireModalConfirmation={true}
                errorMessage={consentError}
                onAuthorize={() => void handleAuthorizeAiExplanation()}
                onDecline={() => setConsentStatus('declined')}
              />

              <PhishingInvestigationVisual
                isEml={counters.isEmlFormat}
                linkCount={extractedUrls.length}
                isAwareness={counters.isAwarenessAdvisory}
                findingCount={result.findings.length}
              />
              <SecurityResultCard
                result={result}
                aiExplanation={aiExplanation}
                aiLoading={consentStatus === 'loading'}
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
