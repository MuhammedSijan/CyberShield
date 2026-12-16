import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, ArrowRight, Loader2, ShieldAlert, Globe, Link2, Server } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { analyzeUrlSafety } from '../services/securityEngine/urlAnalyzer';
import { extractUrlMetadata } from '../services/securityEngine/resultAdapters';
import { inspectAndSanitizeUrlForExternal } from '../services/ai/privacySanitizer';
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
import { UrlAnatomyHudVisual } from '../components/hud/ToolHudVisuals';

export const UrlAnalyzer: React.FC = () => {
  const [urlInput, setUrlInput] = useState('');
  const [analyzedUrl, setAnalyzedUrl] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [consentStatus, setConsentStatus] = useState<ConsentStatus>('idle');
  const [consentError, setConsentError] = useState<string | null>(null);
  const [publicSubmitDone, setPublicSubmitDone] = useState(false);
  const [submittingPublicUrl, setSubmittingPublicUrl] = useState(false);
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
      setConsentStatus('idle');
      setConsentError(null);
      setPublicSubmitDone(false);
      setAiExplanation(null);
      setSavedRecord(null);

      const localAudit = analyzeUrlSafety(trimmed);
      const canonicalUrl = String(localAudit.rawDetails?.normalizedUrl || trimmed);
      setAnalyzedUrl(canonicalUrl);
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

      if (!silent) {
        showToast(
          'Local URL Analysis Complete',
          `Assessment: ${localAudit.riskLevel}. External VirusTotal lookup awaits your consent.`,
          'success'
        );
      }
    },
    [saveAuditResult, setSelectedScanForAi, showToast]
  );

  const handleAuthorizeExternalLookup = async (domainOnly: boolean, submitIfNotFound = false) => {
    if (!result || !analyzedUrl) return;
    if (submitIfNotFound) {
      setSubmittingPublicUrl(true);
    } else {
      setConsentStatus('loading');
    }
    setConsentError(null);
    try {
      const { audit: enrichedAudit, aiExplanation: explanation } = await aiService.enrichUrlAudit(
        analyzedUrl,
        result,
        { domainOnly, submitIfNotFound }
      );
      setResult(enrichedAudit);
      setAiExplanation(explanation);
      setConsentStatus('completed');
      if (submitIfNotFound) {
        setPublicSubmitDone(true);
      }

      const saved = await saveAuditResult(enrichedAudit, explanation.summary);
      setSavedRecord(saved);
      setSelectedScanForAi(saved);
    } catch (err: unknown) {
      if (!submitIfNotFound) {
        setConsentStatus('error');
      }
      setConsentError(err instanceof Error ? err.message : 'External URL lookup failed.');
    } finally {
      setSubmittingPublicUrl(false);
    }
  };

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

  const urlMeta = useMemo(() => extractUrlMetadata(result), [result]);
  const sanitizedInfo = useMemo(
    () => inspectAndSanitizeUrlForExternal(analyzedUrl || urlInput),
    [analyzedUrl, urlInput]
  );
  const canOptIntoPublicVtSubmission =
    consentStatus === 'completed' &&
    !publicSubmitDone &&
    Boolean(result?.externalVerificationStatus?.includes('Not automatically submitted to protect URL privacy'));

  return (
    <div className="max-w-7xl mx-auto space-y-6 text-left">
      <ToolHeader
        code="MOD_02 // LINK TELEMETRY"
        title="URL Safety Analyzer"
        subtitle="Parses domain hierarchy, deceptive subdomains, Punycode IDNs, numeric IP hosts, and redirect queries—plus VirusTotal lookup without visiting the target."
        icon={<Globe className="h-5 w-5" />}
        rightSlot={
          <span className="font-mono text-[11px] px-3 py-1.5 rounded border border-[#343840] bg-[#17191D] text-[#78B69A] inline-flex items-center gap-2">
            <ShieldAlert className="h-3.5 w-3.5" />
            NO AUTO-NAVIGATION
          </span>
        }
      />

      {/* Full-Width Probe Input Console */}
      <form onSubmit={handleSubmit} className="cs-panel rounded p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="url-analyzer-input" className="font-mono text-xs uppercase tracking-wider text-[#A3A6AD]">
            TARGET_URL // SUBMIT ENDPOINT FOR STRUCTURAL TRACE
          </label>
          {urlInput && (
            <button
              type="button"
              onClick={() => {
                setUrlInput('');
                setResult(null);
                setAiExplanation(null);
                setSavedRecord(null);
              }}
              className="font-mono text-xs text-[#747982] hover:text-[#F2F2F3] flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" /> CLEAR
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="url-analyzer-input"
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com/login"
            className="flex-1 h-12 px-4 rounded border border-[#343840] bg-[#101114] text-[#F2F2F3] text-sm font-mono placeholder:text-[#747982]"
          />
          <button
            type="submit"
            disabled={isAnalyzing || consentStatus === 'loading'}
            className="h-12 px-6 bg-[#F2F2F3] hover:bg-white disabled:opacity-60 text-[#101114] text-sm font-semibold rounded transition-colors flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            {isAnalyzing || consentStatus === 'loading' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Inspecting...
              </>
            ) : (
              <>
                <span>Inspect URL</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>

        {/* Sample Payload Chips */}
        <div className="pt-2 border-t border-[#343840] flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#747982] mr-1">
            SAMPLES:
          </span>
          {samples.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                setUrlInput(sample.url);
                void runAnalysis(sample.url);
              }}
              className="px-2.5 py-1 rounded border border-[#343840] bg-[#17191D] hover:bg-[#24272D] hover:border-[#A8A0C8]/50 text-xs text-[#A3A6AD] hover:text-[#F2F2F3] transition-colors cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </form>

      {/* Link Breakdown Trace Diagram + Forensic Result */}
      {result ? (
        <div className="space-y-6" aria-live="polite">
          {result.overallStatus !== 'failed' && (
            <div className="space-y-3">
              <ExternalProcessingConsent
                title="Check VirusTotal, DNS/RDAP Intel & ShieldAI"
                description="Local Public Suffix List, homoglyph, and heuristic inspection completed in browser memory. Authorize sending the sanitized URL (or domain host only) to external intelligence services."
                recipientLabel="VirusTotal, Google DoH/RDAP & Gemini"
                transmittedItems={[
                  sanitizedInfo.hadSensitiveElements
                    ? `Sensitive tokens/fragments stripped (${sanitizedInfo.warnings.join(' ')})`
                    : 'Credentials, fragments, and known token keys stripped before sending',
                  'Cache-only VirusTotal GET lookup first (never auto-submitted if 404 Not Found)',
                  ...(sanitizedInfo.domainOnlyUrl
                    ? [`Optional domain-only payload: ${sanitizedInfo.domainOnlyUrl}`]
                    : []),
                ]}
                sanitizedPreview={sanitizedInfo.sanitizedUrl}
                caveatNote="Never check private password-reset or OAuth URLs on public scanners unless domain-only lookup is selected."
                status={consentStatus}
                primaryActionLabel="Check Reputation (Sanitized)"
                secondaryActionLabel={sanitizedInfo.domainOnlyUrl ? 'Check Domain Host Only' : undefined}
                errorMessage={consentError}
                onAuthorize={() => void handleAuthorizeExternalLookup(false, false)}
                onSecondaryAuthorize={
                  sanitizedInfo.domainOnlyUrl
                    ? () => void handleAuthorizeExternalLookup(true, false)
                    : undefined
                }
                onDecline={() => setConsentStatus('declined')}
              />

              {canOptIntoPublicVtSubmission && (
                <div className="p-4 rounded bg-[#D9B16F]/10 border border-[#D9B16F]/35 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 text-left">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#D9B16F]">
                      OPTIONAL PUBLIC VIRUSTOTAL SUBMISSION
                    </p>
                    <p className="text-xs text-[#F2F2F3]">
                      No cached VirusTotal report existed. You may explicitly authorize submitting the sanitized URL to VirusTotal&apos;s public scan queue.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={submittingPublicUrl}
                    onClick={() => void handleAuthorizeExternalLookup(false, true)}
                    className="h-9 px-4 rounded bg-[#D9B16F] hover:bg-[#D9B16F]/90 text-[#101114] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {submittingPublicUrl && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Submit Sanitized URL Publicly
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3-Node Visual Connection Trace */}
          {Boolean(urlMeta.hostname) && (
            <div className="cs-panel-deep rounded p-5 space-y-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A8A0C8] block">
                CONNECTION_BREAKDOWN // PARSED SEGMENTS
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative">
                <div className="p-4 rounded bg-[#1D2025] border border-[#343840] space-y-1">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-[#747982]">
                    <Link2 className="h-3.5 w-3.5 text-[#A8A0C8]" />
                    <span>01 // TRANSPORT</span>
                  </div>
                  <p className="font-mono text-sm font-semibold text-[#F2F2F3]">
                    {urlMeta.protocol} (Port {urlMeta.port})
                  </p>
                  <p className="text-xs text-[#747982]">
                    {urlMeta.protocol === 'https:' ? 'TLS encrypted (not proof of safety)' : 'Unencrypted or non-HTTPS scheme'}
                  </p>
                </div>

                <div className="p-4 rounded bg-[#1D2025] border border-[#343840] space-y-1">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-[#747982]">
                    <Server className="h-3.5 w-3.5 text-[#8B9DB4]" />
                    <span>02 // DOMAIN ANATOMY</span>
                  </div>
                  <p className="font-mono text-sm font-semibold text-[#F2F2F3] break-all">
                    {urlMeta.hostname}
                  </p>
                  <p className="font-mono text-xs text-[#A3A6AD]">
                    Sub: {urlMeta.subdomain || 'none'} • Apex: {urlMeta.apexDomain || '—'}
                    {urlMeta.isIpAddress && ' • RAW IP HOST'}
                  </p>
                </div>

                <div className="p-4 rounded bg-[#1D2025] border border-[#343840] space-y-1">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-[#747982]">
                    <Globe className="h-3.5 w-3.5 text-[#78B69A]" />
                    <span>03 // REPUTATION PROBE</span>
                  </div>
                  <p className="font-mono text-sm font-semibold text-[#F2F2F3]">
                    {result.externalVerificationPerformed ? 'VirusTotal Queried' : 'Local Only / Pending'}
                  </p>
                  <p className="text-xs text-[#A3A6AD] truncate">
                    {result.externalVerificationStatus || 'Awaiting user consent'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* URL Anatomy HUD Trace */}
          <UrlAnatomyHudVisual
            protocol={urlMeta.protocol === 'unknown' ? 'https:' : urlMeta.protocol}
            subdomain={urlMeta.subdomain === 'none' ? '' : urlMeta.subdomain}
            apexDomain={urlMeta.apexDomain !== '—' ? urlMeta.apexDomain : urlMeta.hostname || 'target.domain'}
            pathname={urlMeta.pathname}
            domainIntel={urlMeta.domainIntel as Record<string, unknown> | undefined}
            isScanning={isAnalyzing || consentStatus === 'loading'}
          />

          <SecurityResultCard
            result={result}
            aiExplanation={aiExplanation}
            aiLoading={consentStatus === 'loading'}
            savedRecord={savedRecord}
          />
        </div>
      ) : (
        <div className="cs-panel-deep border-dashed rounded p-12 text-center space-y-3">
          <Globe className="h-8 w-8 text-[#747982] mx-auto" />
          <h3 className="font-display text-base font-semibold text-[#F2F2F3]">
            Submit Any Link for Structural Telemetry
          </h3>
          <p className="text-sm text-[#A3A6AD] max-w-md mx-auto leading-relaxed">
            Paste a URL above or choose a sample link to inspect hostname segments, redirect chains, VirusTotal reputation, and explainable risk indicators.
          </p>
        </div>
      )}
    </div>
  );
};

export default UrlAnalyzer;
