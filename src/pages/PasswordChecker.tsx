import React, { useState } from 'react';
import { Eye, EyeOff, Copy, Lock, Loader2, RefreshCw, KeyRound, CheckCircle2, XCircle, ShieldAlert } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { analyzePasswordHealth } from '../services/securityEngine/passwordAnalyzer';
import { generateSecurePassword } from '../services/securityEngine/passwordGenerator';
import { checkPasswordPwnedKAnonymity, type PwnedPasswordCheckResult } from '../services/securityEngine/pwnedPasswords';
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
import { PasswordStrengthVisual } from '../components/hud/ToolHudVisuals';

export const PasswordChecker: React.FC = () => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [consentStatus, setConsentStatus] = useState<ConsentStatus>('idle');
  const [consentError, setConsentError] = useState<string | null>(null);
  const [breachStatus, setBreachStatus] = useState<ConsentStatus>('idle');
  const [breachResult, setBreachResult] = useState<PwnedPasswordCheckResult | null>(null);
  const [result, setResult] = useState<SecurityAuditResult | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiExplanationResult | null>(null);
  const [savedRecord, setSavedRecord] = useState<ScanRecord | null>(null);
  const [suggestions, setSuggestions] = useState<Array<{ password: string; label: string }>>([]);

  const { showToast } = useToast();
  const { saveAuditResult } = useSecurity();

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      showToast('Input Required', 'Enter a password to evaluate locally.', 'warning');
      return;
    }

    setIsAnalyzing(true);
    setConsentStatus('idle');
    setConsentError(null);
    setBreachStatus('idle');
    setBreachResult(null);
    setAiExplanation(null);
    setSavedRecord(null);

    const localAudit = analyzePasswordHealth(password);
    setResult(localAudit);
    setIsAnalyzing(false);

    if (localAudit.riskScore >= 40) {
      setSuggestions([
        {
          password: generateSecurePassword({
            length: 16,
            includeUppercase: true,
            includeLowercase: true,
            includeNumbers: true,
            includeSymbols: true,
            excludeAmbiguous: true,
          }),
          label: '16-char high-entropy replacement',
        },
        {
          password: generateSecurePassword({
            length: 20,
            includeUppercase: true,
            includeLowercase: true,
            includeNumbers: true,
            includeSymbols: false,
            excludeAmbiguous: true,
          }),
          label: '20-char alphanumeric replacement',
        },
      ]);
    } else {
      setSuggestions([]);
    }

    const saved = await saveAuditResult(
      localAudit,
      localAudit.displayClassification || localAudit.riskLevel
    );
    setSavedRecord(saved);

    showToast(
      'Password Evaluated Locally',
      `Classification: ${localAudit.displayClassification || localAudit.riskLevel}`,
      'success'
    );
  };

  const handleAuthorizeMetadataAdvice = async () => {
    if (!result) return;
    setConsentStatus('loading');
    setConsentError(null);
    try {
      const explanation = await aiService.explainPasswordMetadata(result);
      setAiExplanation(explanation);
      setConsentStatus('completed');
    } catch (err: unknown) {
      setConsentStatus('error');
      setConsentError(err instanceof Error ? err.message : 'Unable to fetch metadata guidance.');
    }
  };

  const handleAuthorizeBreachCheck = async () => {
    if (!password) return;
    setBreachStatus('loading');
    const res = await checkPasswordPwnedKAnonymity(password);
    setBreachResult(res);
    setBreachStatus(res.status === 'unavailable' ? 'error' : 'completed');
  };

  const raw = (result?.rawDetails || {}) as Record<string, unknown>;

  const liveChecks = [
    { label: '12+ Characters', pass: password.length >= 12 },
    { label: 'Uppercase (A-Z)', pass: /[A-Z]/.test(password) },
    { label: 'Lowercase (a-z)', pass: /[a-z]/.test(password) },
    { label: 'Digits (0-9)', pass: /\d/.test(password) },
    { label: 'Symbols (!@#...)', pass: /[^A-Za-z0-9]/.test(password) },
    { label: 'No Common Roots', pass: result ? !raw.isCommonWord : password.length > 0 },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6 text-left">
      <ToolHeader
        code="MOD_06 // LOCAL ENTROPY LAB"
        title="Password Health Checker"
        subtitle="Inspects character diversity, entropy bits, sequence patterns, l33tspeak substitutions, and brute-force resistance strictly inside your browser."
        icon={<KeyRound className="h-5 w-5" />}
        rightSlot={
          <span className="font-mono text-[11px] px-3 py-1.5 rounded border border-[#343840] bg-[#17191D] text-[#78B69A] inline-flex items-center gap-2">
            <Lock className="h-3.5 w-3.5" />
            NEVER LOGGED OR STORED
          </span>
        }
      />

      {/* Top Password Input & Live Pool Telemetry Console */}
      <form onSubmit={handleAnalyze} className="cs-panel rounded p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <label htmlFor="pwd-checker-input" className="font-mono text-xs uppercase tracking-wider text-[#A3A6AD]">
            CREDENTIAL_INPUT // LOCAL MEMORY EVALUATION ONLY
          </label>
          <span className="font-mono text-xs text-[#747982]">
            LENGTH: <strong className="text-[#F2F2F3]">{password.length}</strong> CHARS
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <input
              id="pwd-checker-input"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password to inspect locally..."
              autoComplete="off"
              className="w-full h-12 pl-4 pr-11 rounded border border-[#343840] bg-[#101114] text-[#F2F2F3] text-sm font-mono placeholder:text-[#747982]"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#747982] hover:text-[#F2F2F3] cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {password && (
              <button
                type="button"
                onClick={() => {
                  setPassword('');
                  setResult(null);
                  setBreachStatus('idle');
                  setBreachResult(null);
                  setAiExplanation(null);
                  setSavedRecord(null);
                  setSuggestions([]);
                }}
                className="h-12 px-4 rounded border border-[#343840] bg-[#17191D] text-xs font-medium text-[#A3A6AD] hover:text-[#F2F2F3] flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Clear
              </button>
            )}
            <button
              type="submit"
              disabled={isAnalyzing || !password}
              className="h-12 px-6 bg-[#F2F2F3] hover:bg-white disabled:opacity-50 text-[#101114] text-sm font-semibold rounded transition-colors flex items-center gap-2 cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Evaluating...
                </>
              ) : (
                'Evaluate Strength'
              )}
            </button>
          </div>
        </div>

        {/* Demonstration Sample Inputs (100% client-side) */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#747982] mr-1">
            DEMO SAMPLES:
          </span>
          {[
            { label: 'Weak Dictionary', value: 'password123' },
            { label: 'Moderate Mixed Pattern', value: 'Summer2026!' },
            { label: 'Strong NIST Passphrase', value: 'quantum cobalt harbor orbital telescope' },
          ].map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                setPassword(sample.value);
                setConsentStatus('idle');
                setConsentError(null);
                setBreachStatus('idle');
                setBreachResult(null);
                setAiExplanation(null);
                setSavedRecord(null);
                const audit = analyzePasswordHealth(sample.value);
                setResult(audit);
                setSuggestions(
                  audit.riskScore >= 40
                    ? [
                        {
                          password: generateSecurePassword({
                            length: 16,
                            includeUppercase: true,
                            includeLowercase: true,
                            includeNumbers: true,
                            includeSymbols: true,
                            excludeAmbiguous: true,
                          }),
                          label: '16-char high-entropy replacement',
                        },
                      ]
                    : []
                );
              }}
              className="px-3 py-1 rounded border border-[#343840] bg-[#17191D] hover:border-[#A8A0C8]/50 hover:bg-[#24272D] text-xs font-medium text-[#A3A6AD] hover:text-[#F2F2F3] transition-colors cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {/* Live Character Pool Matrix */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
          {liveChecks.map((item) => (
            <div
              key={item.label}
              className={`px-3 py-2 rounded border text-xs flex items-center gap-2 ${item.pass
                ? 'bg-[#78B69A]/10 border-[#78B69A]/35 text-[#F2F2F3]'
                : 'bg-[#17191D] border-[#343840] text-[#747982]'
                }`}
            >
              {item.pass ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-[#78B69A] shrink-0" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-[#747982] shrink-0" />
              )}
              <span className="truncate">{item.label}</span>
            </div>
          ))}
        </div>
      </form>

      {result ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Entropy & Generated Replacements Column */}
          <div className="lg:col-span-5 space-y-5">
            <div className="cs-panel rounded p-5 space-y-4">
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#A8A0C8] block border-b border-[#343840] pb-2.5">
                ENTROPY &amp; CRACK RESISTANCE
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded bg-[#17191D] border border-[#343840]">
                  <span className="font-mono text-[10px] uppercase text-[#747982] block">ENTROPY</span>
                  <span className="font-mono text-xl font-bold text-[#F2F2F3] mt-0.5 block">
                    {String(raw.entropyBits ?? 0)} bits
                  </span>
                </div>
                <div className="p-3.5 rounded bg-[#17191D] border border-[#343840]">
                  <span className="font-mono text-[10px] uppercase text-[#747982] block">CRACK ESTIMATE</span>
                  <span className="font-mono text-sm font-semibold text-[#A8A0C8] mt-1 block">
                    {String(raw.estimatedCrackTime || 'Unknown')}
                  </span>
                </div>
              </div>
            </div>

            {suggestions.length > 0 && (
              <div className="cs-panel rounded p-5 space-y-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#78B69A] block">
                  HIGH-ENTROPY ALTERNATIVES (EPHEMERAL)
                </span>
                {suggestions.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded bg-[#17191D] border border-[#343840] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs sm:text-sm font-semibold text-[#F2F2F3] truncate select-all">
                        {item.password}
                      </p>
                      <p className="text-xs text-[#747982] mt-0.5">{item.label}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(item.password);
                        showToast('Copied', 'Generated password copied to clipboard.', 'success');
                      }}
                      className="p-2 rounded border border-[#343840] bg-[#1D2025] hover:bg-[#24272D] text-[#F2F2F3] cursor-pointer shrink-0"
                      aria-label="Copy suggested password"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            <PasswordStrengthVisual
              metrics={result.passwordMetrics}
              hasInput={Boolean(password)}
            />

            <ExternalProcessingConsent
              title="Known Breach Corpus Check (Pwned Passwords k-Anonymity)"
              description="Separately checks whether this password appeared in known public data breaches. Your browser computes SHA-1 locally and transmits ONLY the first 5 characters with Add-Padding: true."
              recipientLabel="Have I Been Pwned Range API (Browser Only)"
              transmittedItems={[
                'First 5 uppercase hexadecimal characters of SHA-1 digest only (never full hash or password)',
                'Never sent to Firebase Cloud Functions, Firestore, or Gemini',
                'Clearly separates structural entropy strength from prior public breach exposure',
              ]}
              caveatNote="SHA-1 is used strictly for HIBP k-anonymity range protocol compatibility, not password storage."
              status={breachStatus}
              primaryActionLabel="Check Public Breach Corpus"
              errorMessage={breachResult?.status === 'unavailable' ? breachResult.note : null}
              onAuthorize={() => void handleAuthorizeBreachCheck()}
              onDecline={() => setBreachStatus('declined')}
            />

            {breachResult && breachResult.status !== 'unavailable' && (
              <div
                role="status"
                aria-live="polite"
                className={`p-4 rounded border space-y-1.5 ${
                  breachResult.status === 'breached'
                    ? 'bg-[#D97878]/10 border-[#D97878]/45 text-[#F2F2F3]'
                    : 'bg-[#78B69A]/10 border-[#78B69A]/45 text-[#F2F2F3]'
                }`}
              >
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider">
                  {breachResult.status === 'breached' ? (
                    <>
                      <ShieldAlert className="h-4 w-4 text-[#D97878]" />
                      <span className="text-[#D97878]">KNOWN BREACH EXPOSURE ({breachResult.breachCount.toLocaleString()} OCCURRENCES)</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-[#78B69A]" />
                      <span className="text-[#78B69A]">NO MATCH IN PWNED PASSWORDS CORPUS</span>
                    </>
                  )}
                </div>
                <p className="text-xs text-[#A3A6AD] leading-relaxed">{breachResult.note}</p>
                <p className="font-mono text-[10px] text-[#747982]">
                  PREFIX TRANSMITTED: {breachResult.sha1Prefix} • SUFFIX COMPARED LOCALLY IN BROWSER
                </p>
              </div>
            )}

            <ExternalProcessingConsent
              title="Optional ShieldAI Hardening Guidance (Numeric Metrics Only)"
              description="Your password remains strictly in local browser memory. Authorize only if you want AI coaching based on anonymous character-length and entropy counts."
              recipientLabel="ShieldAI / Gemini via Cloud Function"
              transmittedItems={[
                `Length (${String(raw.length ?? result.passwordMetrics?.length ?? 0)}) & entropy estimate (${String(raw.entropyBits ?? result.passwordMetrics?.entropyBits ?? 0)} bits)`,
                `Strength band (${result.displayClassification || result.riskLevel}) & character-class booleans only`,
                'Never transmits raw passwords, hashes, patterns, or fragments',
              ]}
              status={consentStatus}
              primaryActionLabel="Request Metadata-Only Guidance"
              errorMessage={consentError}
              onAuthorize={() => void handleAuthorizeMetadataAdvice()}
              onDecline={() => setConsentStatus('declined')}
            />
            <SecurityResultCard
              result={result}
              aiExplanation={aiExplanation}
              aiLoading={consentStatus === 'loading'}
              savedRecord={savedRecord}
              allowAiExplain={false}
            />
          </div>
        </div>
      ) : (
        <div className="cs-panel-deep border-dashed rounded p-10 text-center space-y-2.5">
          <KeyRound className="h-8 w-8 text-[#747982] mx-auto" />
          <h3 className="font-display text-base font-semibold text-[#F2F2F3]">
            Ready for Local Entropy Audit
          </h3>
          <p className="text-sm text-[#A3A6AD] max-w-md mx-auto">
            Evaluate password complexity, pattern exposure, and estimated resistance without ever transmitting your password externally.
          </p>
        </div>
      )}
    </div>
  );
};

export default PasswordChecker;
