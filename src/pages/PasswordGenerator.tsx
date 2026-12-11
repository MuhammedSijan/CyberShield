import React, { useState, useEffect } from 'react';
import {
  Key, Copy, RefreshCw, Lock, Sliders, Check
} from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { generateSecurePassword } from '../services/securityEngine/passwordGenerator';

interface GeneratedItem {
  value: string;
  copied: boolean;
}

export const PasswordGenerator: React.FC = () => {
  const [length, setLength] = useState(16);
  const [includeUpper, setIncludeUpper] = useState(true);
  const [includeLower, setIncludeLower] = useState(true);
  const [includeNumbers, setIncludeNumbers] = useState(true);
  const [includeSymbols, setIncludeSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true);
  const [passwords, setPasswords] = useState<GeneratedItem[]>([]);

  const { showToast } = useToast();

  const handleGenerate = (silent = false) => {
    if (!includeUpper && !includeLower && !includeNumbers && !includeSymbols) {
      showToast('Validation Error', 'Please select at least one character set.', 'warning');
      return;
    }

    const list: GeneratedItem[] = [];
    for (let i = 0; i < 5; i++) {
      const val = generateSecurePassword({
        length,
        includeUppercase: includeUpper,
        includeLowercase: includeLower,
        includeNumbers,
        includeSymbols,
        excludeAmbiguous
      });
      list.push({ value: val, copied: false });
    }

    setPasswords(list);
    if (!silent) {
      showToast('Generated', 'Cryptographically secure passwords generated via Web Crypto PRNG.', 'success');
    }
  };

  useEffect(() => {
    handleGenerate(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [length, includeUpper, includeLower, includeNumbers, includeSymbols, excludeAmbiguous]);

  const handleCopy = (index: number, val: string) => {
    navigator.clipboard.writeText(val);
    setPasswords(prev => prev.map((p, i) => i === index ? { ...p, copied: true } : p));
    showToast('Copied to Clipboard', 'Password copied safely.', 'success');
    setTimeout(() => {
      setPasswords(prev => prev.map((p, i) => i === index ? { ...p, copied: false } : p));
    }, 2000);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 py-4 text-left">
      {/* HEADER */}
      <div className="border-b border-slate-200 dark:border-[#27354D] pb-6 space-y-1.5">
        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-900/60 text-cyan-700 dark:text-cyan-300 text-xs font-semibold">
          <Key className="h-3.5 w-3.5" />
          <span>Cryptographic PRNG</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FC] tracking-tight">
          Secure Password Generator
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#A7B3C8] max-w-2xl leading-relaxed">
          Generate cryptographically secure high-entropy passphrases using the browser Web Crypto API (crypto.getRandomValues). Zero external tracking or server transit.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        {/* CONFIGURATION CONTROLS (5 cols) */}
        <div className="md:col-span-5 bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] rounded-2xl p-6 shadow-sm space-y-6">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-[#172238]">
            <Sliders className="h-4 w-4 text-primary" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-[#F5F7FC]">
              Parameters
            </h2>
          </div>

          {/* Length Slider */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs font-semibold">
              <span className="text-slate-600 dark:text-[#A7B3C8]">Character Length</span>
              <span className="font-mono text-primary text-sm font-bold bg-primary/10 border border-primary/20 px-2 py-0.5 rounded">
                {length} chars
              </span>
            </div>
            <input
              type="range"
              min={8}
              max={64}
              value={length}
              onChange={(e) => setLength(Number(e.target.value))}
              className="w-full accent-primary h-2 bg-slate-200 dark:bg-[#172238] rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>8 (Minimum)</span>
              <span>16 (Recommended)</span>
              <span>64 (Maximum)</span>
            </div>
          </div>

          {/* Character Toggles */}
          <div className="space-y-3 pt-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A7B3C8] block">
              Character Pools
            </span>

            <label className="flex items-center justify-between text-xs text-slate-800 dark:text-[#F5F7FC] cursor-pointer">
              <span>Uppercase Letters (A-Z)</span>
              <input
                type="checkbox"
                checked={includeUpper}
                onChange={(e) => setIncludeUpper(e.target.checked)}
                className="rounded border-slate-300 dark:border-[#27354D] text-primary focus:ring-primary h-4 w-4"
              />
            </label>

            <label className="flex items-center justify-between text-xs text-slate-800 dark:text-[#F5F7FC] cursor-pointer">
              <span>Lowercase Letters (a-z)</span>
              <input
                type="checkbox"
                checked={includeLower}
                onChange={(e) => setIncludeLower(e.target.checked)}
                className="rounded border-slate-300 dark:border-[#27354D] text-primary focus:ring-primary h-4 w-4"
              />
            </label>

            <label className="flex items-center justify-between text-xs text-slate-800 dark:text-[#F5F7FC] cursor-pointer">
              <span>Numeric Digits (0-9)</span>
              <input
                type="checkbox"
                checked={includeNumbers}
                onChange={(e) => setIncludeNumbers(e.target.checked)}
                className="rounded border-slate-300 dark:border-[#27354D] text-primary focus:ring-primary h-4 w-4"
              />
            </label>

            <label className="flex items-center justify-between text-xs text-slate-800 dark:text-[#F5F7FC] cursor-pointer">
              <span>Special Symbols (!@#$)</span>
              <input
                type="checkbox"
                checked={includeSymbols}
                onChange={(e) => setIncludeSymbols(e.target.checked)}
                className="rounded border-slate-300 dark:border-[#27354D] text-primary focus:ring-primary h-4 w-4"
              />
            </label>

            <div className="h-px bg-slate-100 dark:border-[#172238] my-2" />

            <label className="flex items-center justify-between text-xs text-slate-800 dark:text-[#F5F7FC] cursor-pointer">
              <div>
                <span>Exclude Ambiguous</span>
                <span className="block text-[10px] text-slate-400">Omits 0, O, o, 1, l, I</span>
              </div>
              <input
                type="checkbox"
                checked={excludeAmbiguous}
                onChange={(e) => setExcludeAmbiguous(e.target.checked)}
                className="rounded border-slate-300 dark:border-[#27354D] text-primary focus:ring-primary h-4 w-4"
              />
            </label>
          </div>

          <button
            onClick={() => handleGenerate(false)}
            className="w-full py-2.5 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Regenerate Pool</span>
          </button>
        </div>

        {/* RESULTS LIST (7 cols) */}
        <div className="md:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#A7B3C8]">
              Generated Cryptographic Candidates (5)
            </h2>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
              <Lock className="h-3 w-3" /> Web Crypto API
            </span>
          </div>

          <div className="space-y-3">
            {passwords.map((item, idx) => (
              <div
                key={idx}
                className="p-4 bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] rounded-xl flex items-center justify-between gap-3 shadow-xs hover:border-primary/40 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-mono text-slate-400 block mb-0.5">Option {idx + 1}</span>
                  <p className="font-mono text-xs sm:text-sm font-bold text-slate-900 dark:text-[#F5F7FC] truncate select-all">
                    {item.value}
                  </p>
                </div>
                <button
                  onClick={() => handleCopy(idx, item.value)}
                  className={`p-2.5 rounded-lg border transition-all shrink-0 cursor-pointer flex items-center gap-1.5 text-xs font-semibold ${
                    item.copied
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 text-emerald-600 dark:text-emerald-400'
                      : 'border-slate-200 dark:border-[#27354D] hover:bg-slate-50 dark:hover:bg-[#172238] text-slate-700 dark:text-[#F5F7FC]'
                  }`}
                  title="Copy Password"
                >
                  {item.copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>

          <div className="p-4 bg-slate-50 dark:bg-[#0B1020]/50 border border-slate-200 dark:border-[#27354D] rounded-xl text-xs text-slate-500 dark:text-[#A7B3C8] space-y-1">
            <p className="font-semibold text-slate-700 dark:text-[#F5F7FC]">
              Security Note:
            </p>
            <p className="leading-relaxed text-[11px]">
              Passwords generated here are never logged in scan history or sent to our servers. Store newly generated credentials immediately in an encrypted password manager.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PasswordGenerator;
