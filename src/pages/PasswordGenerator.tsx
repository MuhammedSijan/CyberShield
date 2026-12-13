import React, { useState, useEffect, useCallback } from 'react';
import { Copy, RefreshCw, Sliders, Check, Eye, EyeOff } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { generateSecurePassword } from '../services/securityEngine/passwordGenerator';
import { analyzePasswordHealth } from '../services/securityEngine/passwordAnalyzer';
import { PasswordGenIllustration } from '../components/illustrations/CyberIllustrations';

interface GeneratedCandidate {
  value: string;
  copied: boolean;
  entropyBits: number;
  strengthLabel: string;
}

export const PasswordGenerator: React.FC = () => {
  const [length, setLength] = useState(16);
  const [includeUpper, setIncludeUpper] = useState(true);
  const [includeLower, setIncludeLower] = useState(true);
  const [includeNumbers, setIncludeNumbers] = useState(true);
  const [includeSymbols, setIncludeSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true);
  const [revealPasswords, setRevealPasswords] = useState(true);
  const [candidates, setCandidates] = useState<GeneratedCandidate[]>([]);

  const { showToast } = useToast();

  const generatePool = useCallback(
    (silent = false) => {
      if (!includeUpper && !includeLower && !includeNumbers && !includeSymbols) {
        showToast('Character Pool Required', 'Select at least one character type.', 'warning');
        return;
      }

      const list: GeneratedCandidate[] = [];
      for (let i = 0; i < 4; i++) {
        const value = generateSecurePassword({
          length,
          includeUppercase: includeUpper,
          includeLowercase: includeLower,
          includeNumbers,
          includeSymbols,
          excludeAmbiguous,
        });
        const audit = analyzePasswordHealth(value);
        const entropyBits = Number(audit.rawDetails?.entropyBits ?? 0);
        const strengthLabel =
          entropyBits >= 80 ? 'Very Strong' : entropyBits >= 60 ? 'Strong' : 'Moderate';
        list.push({ value, copied: false, entropyBits, strengthLabel });
      }

      setCandidates(list);
      if (!silent) {
        showToast('Passwords Generated', 'Created using Web Crypto API randomness.', 'success');
      }
    },
    [length, includeUpper, includeLower, includeNumbers, includeSymbols, excludeAmbiguous, showToast]
  );

  useEffect(() => {
    generatePool(true);
  }, [generatePool]);

  const handleCopy = (index: number, val: string) => {
    navigator.clipboard.writeText(val);
    setCandidates((prev) => prev.map((c, i) => (i === index ? { ...c, copied: true } : c)));
    showToast('Copied', 'Password copied to clipboard.', 'success');
    setTimeout(() => {
      setCandidates((prev) => prev.map((c, i) => (i === index ? { ...c, copied: false } : c)));
    }, 1800);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 text-left">
      <div className="cs-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="p-3 rounded-2xl bg-[#EFF6F0] border border-[#DDECE1] w-fit shrink-0">
          <PasswordGenIllustration className="w-12 h-12" />
        </div>
        <div className="space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#31845B]">
            Cryptographic PRNG
          </span>
          <h2 className="font-display text-3xl font-bold text-[#202A24] tracking-tight">
            Secure Password Generator
          </h2>
          <p className="text-sm text-[#68736C] max-w-2xl leading-relaxed">
            Generates unpredictable passwords locally using crypto.getRandomValues(). Generated passwords are never stored in Firestore or sent to Gemini.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-5 cs-card rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E3E9E3]">
            <Sliders className="h-4 w-4 text-[#477B60]" />
            <h3 className="font-display text-base font-bold text-[#202A24]">
              Configuration
            </h3>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
              <label htmlFor="pwd-gen-length" className="text-[#202A24]">
                Password Length
              </label>
              <span className="font-mono text-[#477B60] bg-[#EFF6F0] border border-[#DDECE1] px-2.5 py-0.5 rounded-full">
                {length} chars
              </span>
            </div>
            <input
              id="pwd-gen-length"
              type="range"
              min={8}
              max={64}
              value={length}
              onChange={(e) => setLength(Number(e.target.value))}
              className="w-full accent-[#477B60] cursor-pointer"
            />
            <div className="flex justify-between text-xs text-[#68736C]">
              <span>8</span>
              <span>16 recommended</span>
              <span>64</span>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            {[
              { label: 'Uppercase Letters (A-Z)', checked: includeUpper, onChange: setIncludeUpper },
              { label: 'Lowercase Letters (a-z)', checked: includeLower, onChange: setIncludeLower },
              { label: 'Numbers (0-9)', checked: includeNumbers, onChange: setIncludeNumbers },
              { label: 'Symbols (!@#$...)', checked: includeSymbols, onChange: setIncludeSymbols },
              { label: 'Exclude Ambiguous (0, O, 1, l, I)', checked: excludeAmbiguous, onChange: setExcludeAmbiguous },
            ].map((opt) => (
              <label key={opt.label} className="flex items-center justify-between cursor-pointer text-[#202A24]">
                <span>{opt.label}</span>
                <input
                  type="checkbox"
                  checked={opt.checked}
                  onChange={(e) => opt.onChange(e.target.checked)}
                  className="rounded border-[#E3E9E3] accent-[#477B60] h-4 w-4"
                />
              </label>
            ))}
          </div>

          <button
            type="button"
            onClick={() => generatePool(false)}
            className="w-full h-11 bg-[#477B60] hover:bg-[#3A664F] text-white text-sm font-semibold rounded-xl transition-colors shadow-cs-tactile flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Generate New Passwords</span>
          </button>
        </div>

        <div className="md:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
              Generated Passwords
            </h3>
            <button
              type="button"
              onClick={() => setRevealPasswords((prev) => !prev)}
              className="text-xs sm:text-sm font-semibold text-[#477B60] hover:underline flex items-center gap-1.5 cursor-pointer"
            >
              {revealPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              <span>{revealPasswords ? 'Mask Values' : 'Reveal Values'}</span>
            </button>
          </div>

          <div className="space-y-3">
            {candidates.map((item, idx) => (
              <div
                key={idx}
                className="cs-card p-4 rounded-xl flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-[#31845B]">{item.strengthLabel}</span>
                    <span className="text-[#68736C] font-mono">• ~{item.entropyBits} bits</span>
                  </div>
                  <p className="font-mono text-sm font-semibold text-[#202A24] truncate select-all">
                    {revealPasswords ? item.value : '•'.repeat(Math.min(item.value.length, 24))}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(idx, item.value)}
                  className={`h-9 px-3.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                    item.copied
                      ? 'bg-[#EFF6F0] border-[#31845B] text-[#246646]'
                      : 'border-[#E3E9E3] bg-white hover:bg-[#F0F5F0] text-[#202A24]'
                  }`}
                >
                  {item.copied ? <Check className="h-4 w-4 text-[#31845B]" /> : <Copy className="h-4 w-4" />}
                  <span>{item.copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-[#F0F5F0] border border-[#E3E9E3] text-xs sm:text-sm text-[#68736C]">
            Generated passwords remain strictly in your browser memory and are never saved in scan history or transmitted to external services.
          </div>
        </div>
      </div>
    </div>
  );
};

export default PasswordGenerator;
