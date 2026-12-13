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
      <div className="cs-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="p-3 rounded-2xl bg-[#EFF6F0] border border-[#DDECE1] w-fit shrink-0">
          <UrlIllustration className="w-12 h-12" />
        </div>
        <div className="space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#477B60]">
            Web Link Inspection
          </span>
          <h2 className="font-display text-3xl font-bold text-[#202A24] tracking-tight">
            URL Safety Analyzer
          </h2>
          <p className="text-sm text-[#68736C] max-w-2xl leading-relaxed">
            Parses URL structure, deceptive subdomains, IDN punycode, raw IP hosts, redirect parameters, and queries VirusTotal reputation without opening the destination.
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#EFF6F0] border border-[#DDECE1] flex items-center gap-2.5 text-xs sm:text-sm text-[#202A24]">
        <ShieldAlert className="h-4 w-4 text-[#477B60] shrink-0" />
        <span>
          Submitted URLs are never opened or navigated to in your browser. HTTPS alone is never treated as proof of safety.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-6">
          <form onSubmit={handleSubmit} className="cs-card rounded-2xl p-6 space-y-4">
            <label htmlFor="url-analyzer-input" className="block text-sm font-semibold text-[#202A24]">
              Target URL
            </label>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="url-analyzer-input"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/login"
                className="flex-1 h-11 px-4 rounded-xl border border-[#E3E9E3] bg-white text-[#202A24] text-sm font-mono placeholder:text-[#68736C]/70"
              />
              <button
                type="submit"
                disabled={isAnalyzing || aiLoading}
                className="h-11 px-5 bg-[#477B60] hover:bg-[#3A664F] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors shadow-cs-tactile flex items-center justify-center gap-2 shrink-0 cursor-pointer"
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

            <div className="flex items-center justify-between text-xs text-[#68736C]">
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
                  className="hover:text-[#202A24] font-medium flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Clear
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
              Test Samples
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {samples.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setUrlInput(sample.url);
                    void runAnalysis(sample.url);
                  }}
                  className="p-3.5 rounded-xl border border-[#E3E9E3] bg-white hover:border-[#477B60]/50 hover:bg-[#EFF6F0]/60 text-left transition-colors cursor-pointer"
                >
                  <p className="text-xs sm:text-sm font-semibold text-[#202A24]">{sample.label}</p>
                  <p className="text-xs font-mono text-[#68736C] truncate mt-0.5">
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
            <div className="cs-card border-dashed rounded-2xl p-10 text-center space-y-3">
              <UrlIllustration className="w-14 h-14 mx-auto" />
              <h3 className="font-display text-base font-bold text-[#202A24]">Enter a URL to Inspect</h3>
              <p className="text-sm text-[#68736C] max-w-sm mx-auto leading-relaxed">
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
