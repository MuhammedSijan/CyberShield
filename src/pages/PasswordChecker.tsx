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
      <div className="cs-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="p-3 rounded-2xl bg-[#EFF6F0] border border-[#DDECE1] w-fit shrink-0">
          <PasswordCheckIllustration className="w-12 h-12" />
        </div>
        <div className="space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#477B60]">
            Local Entropy &amp; Pattern Audit
          </span>
          <h2 className="font-display text-3xl font-bold text-[#202A24] tracking-tight">
            Password Health Checker
          </h2>
          <p className="text-sm text-[#68736C] max-w-2xl leading-relaxed">
            Inspects length, character diversity, repeated characters, common wordlist roots, l33tspeak substitutions, keyboard sequences, and estimated brute-force resistance inside your browser.
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#EFF6F0] border border-[#DDECE1] flex items-center gap-2.5 text-xs sm:text-sm text-[#202A24]">
        <Lock className="h-4 w-4 text-[#477B60] shrink-0" />
        <span>
          Raw passwords are NEVER sent to Gemini, never logged, and never saved in Firestore scan history.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-6">
          <form onSubmit={handleAnalyze} className="cs-card rounded-2xl p-6 space-y-4">
            <label htmlFor="pwd-checker-input" className="block text-sm font-semibold text-[#202A24]">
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
                className="w-full h-11 pl-4 pr-11 rounded-xl border border-[#E3E9E3] bg-white text-[#202A24] text-sm font-mono placeholder:text-[#68736C]/70"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#68736C] hover:text-[#202A24] cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm text-[#68736C]">
                Length: <strong className="font-mono text-[#202A24]">{password.length}</strong> chars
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
                    className="h-10 px-3.5 rounded-xl border border-[#E3E9E3] bg-white text-xs sm:text-sm font-semibold text-[#68736C] hover:text-[#202A24] hover:bg-[#F0F5F0] flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Clear
                  </button>
                )}

                <button
                  type="submit"
                  disabled={isAnalyzing || !password}
                  className="h-11 px-5 bg-[#477B60] hover:bg-[#3A664F] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors shadow-cs-tactile flex items-center gap-2 cursor-pointer"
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
            <div className="cs-card rounded-2xl p-5 grid grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="p-3.5 rounded-xl bg-[#F8FAF8] border border-[#E3E9E3]">
                <span className="text-[#68736C] block text-xs">Estimated Entropy</span>
                <span className="font-bold text-[#202A24] font-mono mt-0.5 block">
                  {String(raw.entropyBits ?? 0)} bits
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8FAF8] border border-[#E3E9E3]">
                <span className="text-[#68736C] block text-xs">Estimated Crack Time</span>
                <span className="font-bold text-[#202A24] mt-0.5 block">
                  {String(raw.estimatedCrackTime || 'Unknown')}
                </span>
              </div>
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
                Generated Strong Alternatives (Not Saved)
              </h3>
              {suggestions.map((item, idx) => (
                <div
                  key={idx}
                  className="cs-card p-4 rounded-xl flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs sm:text-sm font-semibold text-[#202A24] truncate select-all">
                      {item.password}
                    </p>
                    <p className="text-xs text-[#68736C] mt-0.5">{item.label}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(item.password);
                      showToast('Copied', 'Generated password copied to clipboard.', 'success');
                    }}
                    className="p-2 rounded-xl border border-[#E3E9E3] bg-white hover:bg-[#F0F5F0] text-[#202A24] cursor-pointer shrink-0"
                    aria-label="Copy suggested password"
                  >
                    <Copy className="h-4 w-4" />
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
            <div className="cs-card border-dashed rounded-2xl p-10 text-center space-y-3">
              <PasswordCheckIllustration className="w-14 h-14 mx-auto" />
              <h3 className="font-display text-base font-bold text-[#202A24]">Awaiting Password Input</h3>
              <p className="text-sm text-[#68736C] max-w-sm mx-auto leading-relaxed">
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
