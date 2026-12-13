import React, { useState } from 'react';
import { Eye, EyeOff, Copy, Lock, Loader2, RefreshCw } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { analyzePasswordHealth } from '../services/securityEngine/passwordAnalyzer';
import { generateSecurePassword } from '../services/securityEngine/passwordGenerator';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import type { AiExplanationResult } from '../services/ai/aiTypes';
import type { ScanRecord } from '../firebase/scanService';
import { aiService } from '../services/ai/aiService';
import { SecurityResultCard } from '../components/common/SecurityResultCard';
import { PasswordCheckIllustration } from '../components/illustrations/CyberIllustrations';

export const PasswordChecker: React.FC = () => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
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
    setAiLoading(true);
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

    const explanation = await aiService.explainPasswordMetadata(localAudit);
    setAiExplanation(explanation);
    setAiLoading(false);

    const saved = await saveAuditResult(localAudit, explanation.summary);
    setSavedRecord(saved);

    showToast('Password Evaluated', `Assessment: ${localAudit.riskLevel}`, 'success');
  };

  const raw = (result?.rawDetails || {}) as Record<string, unknown>;

  return (
    <div className="max-w-6xl mx-auto space-y-6 text-left">
      <div className="cs-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="p-3 rounded-2xl bg-cs-lavender border border-cs-border w-fit shrink-0">
          <PasswordCheckIllustration className="w-14 h-14" />
        </div>
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-cs-cobalt">
            Local Entropy &amp; Pattern Audit
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-cs-ink tracking-tight">
            Password Health Checker
          </h2>
          <p className="text-xs sm:text-sm text-cs-inkMuted max-w-2xl">
            Inspects length, character diversity, repeated characters, common wordlist roots, l33tspeak substitutions, keyboard sequences, and estimated brute-force resistance inside your browser.
          </p>
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-cs-surfaceAlt/80 border border-cs-border flex items-center gap-2.5 text-xs text-cs-inkMuted">
        <Lock className="h-4 w-4 text-cs-teal shrink-0" />
        <span>
          Raw passwords are NEVER sent to Gemini, never logged, and never saved in Firestore scan history.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-6">
          <form onSubmit={handleAnalyze} className="cs-card rounded-3xl p-6 space-y-4">
            <label htmlFor="pwd-checker-input" className="block text-sm font-bold text-cs-ink">
              Password to Inspect
            </label>

            <div className="relative">
              <input
                id="pwd-checker-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter a password to evaluate..."
                autoComplete="off"
                className="w-full pl-4 pr-11 py-3 rounded-xl border border-cs-border bg-cs-bg text-cs-ink text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-cs-inkMuted hover:text-cs-ink cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-cs-inkMuted">
                Length: <strong className="font-mono text-cs-ink">{password.length}</strong> chars
              </span>

              <div className="flex items-center gap-2">
                {password && (
                  <button
                    type="button"
                    onClick={() => {
                      setPassword('');
                      setResult(null);
                      setAiExplanation(null);
                      setSavedRecord(null);
                      setSuggestions([]);
                    }}
                    className="px-3 py-2 rounded-xl border border-cs-border text-xs font-bold text-cs-inkMuted hover:bg-cs-surfaceAlt flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" /> Clear
                  </button>
                )}

                <button
                  type="submit"
                  disabled={isAnalyzing || !password}
                  className="px-5 py-2.5 bg-cs-cobalt hover:bg-cs-cobaltHover disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors shadow-cs-tactile flex items-center gap-1.5 cursor-pointer"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Evaluating...
                    </>
                  ) : (
                    'Check Strength'
                  )}
                </button>
              </div>
            </div>
          </form>

          {result && (
            <div className="cs-card rounded-2xl p-5 grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-cs-bg border border-cs-border">
                <span className="text-cs-inkMuted block text-[11px]">Estimated Entropy</span>
                <span className="font-bold text-cs-ink font-mono">
                  {String(raw.entropyBits ?? 0)} bits
                </span>
              </div>
              <div className="p-3 rounded-xl bg-cs-bg border border-cs-border">
                <span className="text-cs-inkMuted block text-[11px]">Estimated Crack Time</span>
                <span className="font-bold text-cs-ink">
                  {String(raw.estimatedCrackTime || 'Unknown')}
                </span>
              </div>
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cs-inkMuted">
                Generated Strong Alternatives (Not Saved)
              </h3>
              {suggestions.map((item, idx) => (
                <div
                  key={idx}
                  className="cs-card p-3.5 rounded-2xl flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-cs-ink truncate select-all">
                      {item.password}
                    </p>
                    <p className="text-[11px] text-cs-inkMuted">{item.label}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(item.password);
                      showToast('Copied', 'Generated password copied to clipboard.', 'success');
                    }}
                    className="p-2 rounded-xl border border-cs-border hover:bg-cs-surfaceAlt text-cs-ink cursor-pointer shrink-0"
                    aria-label="Copy suggested password"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6">
          {result ? (
            <SecurityResultCard
              result={result}
              aiExplanation={aiExplanation}
              aiLoading={aiLoading}
              savedRecord={savedRecord}
              allowAiExplain={false}
            />
          ) : (
            <div className="cs-card border-dashed rounded-3xl p-10 text-center space-y-3">
              <PasswordCheckIllustration className="w-14 h-14 mx-auto" />
              <h3 className="font-display text-sm font-bold text-cs-ink">Awaiting Password Input</h3>
              <p className="text-xs text-cs-inkMuted max-w-sm mx-auto leading-relaxed">
                Enter a password to measure entropy, detect predictable patterns, and get improvement guidance.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PasswordChecker;
