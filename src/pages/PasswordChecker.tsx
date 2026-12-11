import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Key, Eye, EyeOff, Copy, RefreshCw, Lock, Sparkles
} from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { StepProgressScanner } from '../components/common/StepProgressScanner';
import { analyzePasswordHealth } from '../services/securityEngine/passwordAnalyzer';
import { generateSecurePassword } from '../services/securityEngine/passwordGenerator';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import { SecurityResultCard } from '../components/common/SecurityResultCard';

export const PasswordChecker: React.FC = () => {
  const [password, setPassword] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [suggestions, setSuggestions] = useState<Array<{ password: string; explanation: string }>>([]);
  const [result, setResult] = useState<SecurityAuditResult | null>(null);

  const { showToast } = useToast();
  const { addScan } = useSecurity();

  // Generate strong random suggestions using cryptographically secure PRNG
  const generateSuggestions = () => {
    const list = [
      {
        password: generateSecurePassword({
          length: 16,
          includeUppercase: true,
          includeLowercase: true,
          includeNumbers: true,
          includeSymbols: true,
          excludeAmbiguous: true
        }),
        explanation: '16-character high-entropy alphanumeric passphrase with symbols'
      },
      {
        password: generateSecurePassword({
          length: 20,
          includeUppercase: true,
          includeLowercase: true,
          includeNumbers: true,
          includeSymbols: false,
          excludeAmbiguous: true
        }),
        explanation: '20-character high-entropy alphanumeric passphrase (easy to type)'
      }
    ];
    setSuggestions(list);
  };

  const handleAnalyze = () => {
    if (!password.trim()) {
      showToast('Input Required', 'Please enter a password to evaluate.', 'warning');
      return;
    }

    setTempPassword(password);
    setIsAnalyzing(true);
    setShowResults(false);
  };

  const handleScanComplete = () => {
    const auditResult = analyzePasswordHealth(tempPassword);
    setResult(auditResult);
    setIsAnalyzing(false);
    setShowResults(true);

    let contextRiskLevel: 'Safe' | 'Suspicious' | 'Danger' = 'Safe';
    if (auditResult.riskLevel === 'High risk' || auditResult.riskLevel === 'Confirmed malicious') {
      contextRiskLevel = 'Danger';
    } else if (auditResult.riskLevel === 'Suspicious') {
      contextRiskLevel = 'Suspicious';
    }

    // Masked password preview for security history
    const maskedTarget = `${tempPassword.length}-char password (${tempPassword[0]}***${tempPassword[tempPassword.length - 1]})`;

    addScan(
      'password',
      maskedTarget,
      `${auditResult.riskLevel} (${100 - auditResult.riskScore}% Strength)`,
      auditResult.riskScore,
      contextRiskLevel
    );

    if (auditResult.riskScore >= 40) {
      generateSuggestions();
    } else {
      setSuggestions([]);
    }

    showToast('Analysis Completed', 'Credential complexity and entropy evaluated locally.', 'success');
  };

  const handleCopy = (val: string) => {
    navigator.clipboard.writeText(val);
    showToast('Copied to Clipboard', 'Passphrase copied to clipboard.', 'success');
  };

  useEffect(() => {
    setShowResults(false);
  }, [password]);

  return (
    <div className="max-w-5xl mx-auto space-y-8 py-4 text-left">
      {/* HEADER */}
      <div className="border-b border-slate-200 dark:border-[#27354D] pb-6 space-y-1.5">
        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-700 dark:text-amber-300 text-xs font-semibold">
          <Key className="h-3.5 w-3.5" />
          <span>Local Entropy Auditor</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FC] tracking-tight">
          Password Health Checker
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#A7B3C8] max-w-2xl leading-relaxed">
          Evaluate password complexity, character diversity, dictionary vulnerability, and estimated resistance to offline brute-force attacks entirely within your browser.
        </p>
      </div>

      {/* PRIVACY WARNING */}
      <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/30 flex items-start gap-3">
        <Lock className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <div className="text-xs text-slate-700 dark:text-[#A7B3C8] leading-relaxed">
          <strong className="text-slate-900 dark:text-[#F5F7FC]">Zero-Transit Security:</strong> Passwords are never sent across the network, stored in databases, or logged in analytics. All entropy calculations run in local browser memory.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* INPUT PANEL (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FC]">
              Credential to Evaluate
            </h2>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAnalyze()}
                placeholder="Enter password to test (e.g. MySecurePass123!)..."
                className="w-full pl-4 pr-11 py-3 rounded-xl border border-slate-300 dark:border-[#27354D] bg-white dark:bg-[#172238] text-slate-900 dark:text-[#F5F7FC] text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex justify-between items-center pt-1">
              <span className="text-xs text-slate-500 dark:text-[#A7B3C8]">
                Length: <strong className="font-mono text-slate-700 dark:text-[#F5F7FC]">{password.length}</strong> chars
              </span>

              <div className="flex gap-2">
                {password && (
                  <button
                    onClick={() => {
                      setPassword('');
                      setResult(null);
                      setShowResults(false);
                      setSuggestions([]);
                    }}
                    className="px-3 py-2 border border-slate-200 dark:border-[#27354D] hover:bg-slate-50 dark:hover:bg-[#172238] text-slate-600 dark:text-[#A7B3C8] text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  onClick={handleAnalyze}
                  disabled={isAnalyzing || !password.trim()}
                  className="px-6 py-2.5 bg-primary hover:bg-primary-hover disabled:bg-primary/50 text-white text-xs font-semibold rounded-xl transition-all shadow-xs flex items-center gap-2 cursor-pointer"
                >
                  {isAnalyzing ? 'Evaluating...' : 'Check Strength'}
                </button>
              </div>
            </div>
          </div>

          {/* SUGGESTIONS SECTION (WHEN PASSWORD IS WEAK OR MODERATE) */}
          {suggestions.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-primary">
                  Recommended Cryptographic Replacements
                </h3>
              </div>
              <div className="space-y-2">
                {suggestions.map((sug, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border bg-white dark:bg-[#111A2E] border-slate-200 dark:border-[#27354D] flex items-center justify-between gap-3 shadow-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs font-bold text-slate-900 dark:text-[#F5F7FC] truncate select-all">
                        {sug.password}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-[#A7B3C8] mt-0.5 truncate">
                        {sug.explanation}
                      </p>
                    </div>
                    <button
                      onClick={() => handleCopy(sug.password)}
                      className="p-2 border border-slate-200 dark:border-[#27354D] hover:bg-slate-50 dark:hover:bg-[#172238] text-slate-700 dark:text-[#F5F7FC] rounded-lg transition-colors shrink-0 cursor-pointer"
                      title="Copy Passphrase"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RESULTS PANEL (5 cols) */}
        <div className="lg:col-span-5">
          <AnimatePresence mode="wait">
            {isAnalyzing && (
              <StepProgressScanner onComplete={handleScanComplete} />
            )}

            {!isAnalyzing && !showResults && (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="bg-white dark:bg-[#111A2E] border border-dashed border-slate-200 dark:border-[#27354D] rounded-2xl p-8 text-center space-y-3 py-16"
              >
                <div className="p-3.5 bg-slate-100 dark:bg-[#172238] rounded-full w-fit mx-auto text-slate-400">
                  <Key className="h-7 w-7" />
                </div>
                <h3 className="font-bold text-sm text-slate-800 dark:text-[#F5F7FC]">
                  Awaiting Credential
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#A7B3C8] max-w-xs mx-auto leading-relaxed">
                  Enter a password to calculate information entropy bits and estimate brute-force resistance.
                </p>
              </motion.div>
            )}

            {!isAnalyzing && showResults && result && (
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

export default PasswordChecker;
