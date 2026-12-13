import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, ArrowRight, Loader2, ShieldAlert } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { analyzeUrlSafety } from '../services/securityEngine/urlAnalyzer';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import type { AiExplanationResult } from '../services/ai/aiTypes';
import type { ScanRecord } from '../firebase/scanService';
import { aiService } from '../services/ai/aiService';
import { SecurityResultCard } from '../components/common/SecurityResultCard';
import { UrlIllustration } from '../components/illustrations/CyberIllustrations';

export const UrlAnalyzer: React.FC = () => {
  const [urlInput, setUrlInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [result, setResult] = useState<SecurityAuditResult | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiExplanationResult | null>(null);
  const [savedRecord, setSavedRecord] = useState<ScanRecord | null>(null);

  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const { saveAuditResult, setSelectedScanForAi } = useSecurity();

  const runAnalysis = useCallback(
    async (targetUrl: string, silent = false) => {
      const trimmed = targetUrl.trim();
      if (!trimmed) {
        showToast('Input Required', 'Enter a URL to inspect.', 'warning');
        return;
      }

      setIsAnalyzing(true);
      setAiLoading(true);
      setAiExplanation(null);
      setSavedRecord(null);

      const localAudit = analyzeUrlSafety(trimmed);
      setResult(localAudit);
      setIsAnalyzing(false);

      if (localAudit.overallStatus === 'failed') {
        setAiLoading(false);
        return;
      }

      const { audit: enrichedAudit, aiExplanation: explanation } = await aiService.enrichUrlAudit(
        String(localAudit.rawDetails?.normalizedUrl || trimmed),
        localAudit
      );
      setResult(enrichedAudit);
      setAiExplanation(explanation);
      setAiLoading(false);

      const saved = await saveAuditResult(enrichedAudit, explanation.summary);
      setSavedRecord(saved);
      setSelectedScanForAi(saved);

      if (!silent) {
        showToast('URL Inspection Complete', `Assessment: ${enrichedAudit.riskLevel}`, 'success');
      }
    },
    [saveAuditResult, setSelectedScanForAi, showToast]
  );

  useEffect(() => {
    const queryUrl = searchParams.get('url');
    if (queryUrl) {
      setUrlInput(queryUrl);
      void runAnalysis(queryUrl, true);
    }
  }, [searchParams, runAnalysis]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis(urlInput);
  };

  const samples = [
    { label: 'Official Domain', url: 'https://learn.microsoft.com/en-us/security/' },
    { label: 'Deceptive Subdomain Phish', url: 'https://paypal.com.account-update.verify-system.net' },
    { label: 'Lookalike Homoglyph', url: 'https://paypa1-security.com/login' },
    { label: 'Direct IP Address Host', url: 'http://185.220.101.5/login' },
    { label: 'Embedded Credentials', url: 'http://user:secretpass@secure-portal.com' },
    { label: 'Open Redirect Query', url: 'https://example.org/auth?redirect=http://evil-site.tld/login' },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6 text-left">
      <div className="cs-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="p-3 rounded-2xl bg-cs-lavender border border-cs-border w-fit shrink-0">
          <UrlIllustration className="w-14 h-14" />
        </div>
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-cs-cobalt">
            Web Link Inspection
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-cs-ink tracking-tight">
            URL Safety Analyzer
          </h2>
          <p className="text-xs sm:text-sm text-cs-inkMuted max-w-2xl">
            Parses URL structure, deceptive subdomains, IDN punycode, raw IP hosts, redirect parameters, and queries VirusTotal reputation without opening the destination.
          </p>
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-cs-surfaceAlt/80 border border-cs-border flex items-center gap-2.5 text-xs text-cs-inkMuted">
        <ShieldAlert className="h-4 w-4 text-cs-teal shrink-0" />
        <span>
          Submitted URLs are never opened or navigated to in your browser. HTTPS alone is never treated as proof of safety.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-6">
          <form onSubmit={handleSubmit} className="cs-card rounded-3xl p-6 space-y-4">
            <label htmlFor="url-analyzer-input" className="block text-sm font-bold text-cs-ink">
              Target URL
            </label>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="url-analyzer-input"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/login"
                className="flex-1 px-4 py-2.5 rounded-xl border border-cs-border bg-cs-bg text-cs-ink text-sm font-mono"
              />
              <button
                type="submit"
                disabled={isAnalyzing || aiLoading}
                className="px-5 py-2.5 bg-cs-cobalt hover:bg-cs-cobaltHover disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors shadow-cs-tactile flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                {isAnalyzing || aiLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Inspecting...
                  </>
                ) : (
                  <>
                    <span>Analyze URL</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-cs-inkMuted">
              <span>Deterministic local rules + VirusTotal lookup</span>
              {urlInput && (
                <button
                  type="button"
                  onClick={() => {
                    setUrlInput('');
                    setResult(null);
                    setAiExplanation(null);
                    setSavedRecord(null);
                  }}
                  className="hover:text-cs-ink flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" /> Clear
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cs-inkMuted">
              Test Samples
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {samples.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setUrlInput(sample.url);
                    void runAnalysis(sample.url);
                  }}
                  className="p-3.5 rounded-2xl border border-cs-border bg-cs-surface hover:border-cs-cobalt/40 hover:bg-cs-lavender/35 text-left transition-colors cursor-pointer"
                >
                  <p className="text-xs font-bold text-cs-ink">{sample.label}</p>
                  <p className="text-[11px] font-mono text-cs-inkMuted truncate mt-0.5">
                    {sample.url}
                  </p>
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
              <UrlIllustration className="w-14 h-14 mx-auto" />
              <h3 className="font-display text-sm font-bold text-cs-ink">Enter a URL to Inspect</h3>
              <p className="text-xs text-cs-inkMuted max-w-sm mx-auto leading-relaxed">
                Results display structural findings, evidence, VirusTotal reputation status, recommendations, and analysis limitations.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UrlAnalyzer;
