import React, { useState, useEffect, useCallback } from 'react';
import { Copy, RefreshCw, Sliders, Check, Eye, EyeOff, Lock } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { generateSecurePassword } from '../services/securityEngine/passwordGenerator';
import { analyzePasswordHealth } from '../services/securityEngine/passwordAnalyzer';
import { ToolHeader } from '../components/common/ToolHeader';
import { KeyspaceGeneratorVisual } from '../components/hud/ToolHudVisuals';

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
        const entropyBits = Number(audit.passwordMetrics?.entropyBits ?? audit.rawDetails?.entropyBits ?? 0);
        const strengthLabel =
          audit.passwordMetrics?.strengthLabel ||
          (entropyBits >= 80 ? 'Very Strong' : entropyBits >= 60 ? 'Strong' : 'Fair');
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

  const primary = candidates[0];

  return (
    <div className="max-w-6xl mx-auto space-y-6 text-left">
      <ToolHeader
        code="MOD_07 // CRYPTOGRAPHIC CSPRNG"
        title="Secure Password Generator"
        subtitle="Generates unpredictable passkeys locally via crypto.getRandomValues(). Generated strings remain strictly in browser memory."
        icon={<Lock className="h-5 w-5" />}
      />

      {primary && (
        <KeyspaceGeneratorVisual
          length={length}
          entropyBits={primary.entropyBits}
          strengthLabel={primary.strengthLabel}
        />
      )}

      {/* Primary Active Passkey Vault Spotlight */}
      {primary && (
        <div className="cs-hud-frame rounded p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#A8A0C8]">
                PRIMARY_CANDIDATE // ACTIVE KEYSPACE
              </span>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#78B69A]/15 border border-[#78B69A]/40 text-[#78B69A]">
                {primary.strengthLabel} (~{primary.entropyBits} bits)
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRevealPasswords((prev) => !prev)}
              className="font-mono text-xs text-[#A3A6AD] hover:text-[#F2F2F3] flex items-center gap-1.5 cursor-pointer"
            >
              {revealPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{revealPasswords ? 'MASK' : 'REVEAL'}</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex-1 px-4 py-3.5 rounded bg-[#101114] border border-[#343840] font-mono text-base sm:text-lg font-semibold text-[#F2F2F3] break-all select-all">
              {revealPasswords ? primary.value : '•'.repeat(Math.min(primary.value.length, 28))}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(0, primary.value)}
                className={`h-12 px-5 rounded border text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer ${primary.copied
                  ? 'bg-[#78B69A]/15 border-[#78B69A] text-[#78B69A]'
                  : 'bg-[#1D2025] border-[#343840] hover:bg-[#24272D] text-[#F2F2F3]'
                  }`}
              >
                {primary.copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{primary.copied ? 'Copied' : 'Copy'}</span>
              </button>

              <button
                type="button"
                onClick={() => generatePool(false)}
                className="h-12 px-5 rounded bg-[#F2F2F3] hover:bg-white text-[#101114] text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Regenerate</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Controls */}
        <div className="md:col-span-5 cs-panel rounded p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-[#343840]">
            <Sliders className="h-4 w-4 text-[#A8A0C8]" />
            <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[#F2F2F3]">
              Keyspace Controls
            </h3>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs sm:text-sm font-medium">
              <label htmlFor="pwd-gen-length" className="text-[#F2F2F3]">
                Character Length
              </label>
              <span className="font-mono text-xs text-[#A8A0C8] bg-[#17191D] border border-[#343840] px-2.5 py-0.5 rounded">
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
              className="w-full accent-[#A8A0C8] cursor-pointer"
            />
            <div className="flex justify-between font-mono text-[10px] text-[#747982]">
              <span>8</span>
              <span>16 RECOMMENDED</span>
              <span>64</span>
            </div>
          </div>

          <div className="space-y-3 text-sm pt-1">
            {[
              { label: 'Uppercase Letters (A-Z)', checked: includeUpper, onChange: setIncludeUpper },
              { label: 'Lowercase Letters (a-z)', checked: includeLower, onChange: setIncludeLower },
              { label: 'Numbers (0-9)', checked: includeNumbers, onChange: setIncludeNumbers },
              { label: 'Symbols (!@#$...)', checked: includeSymbols, onChange: setIncludeSymbols },
              { label: 'Exclude Ambiguous (0, O, 1, l, I)', checked: excludeAmbiguous, onChange: setExcludeAmbiguous },
            ].map((opt) => (
              <label key={opt.label} className="flex items-center justify-between cursor-pointer text-[#A3A6AD] hover:text-[#F2F2F3]">
                <span>{opt.label}</span>
                <input
                  type="checkbox"
                  checked={opt.checked}
                  onChange={(e) => opt.onChange(e.target.checked)}
                  className="rounded border-[#343840] accent-[#A8A0C8] h-4 w-4"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Alternative Generated Candidates */}
        <div className="md:col-span-7 cs-panel rounded p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#343840] pb-3">
            <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[#A3A6AD]">
              Candidate Pool
            </h3>
            <span className="font-mono text-[11px] text-[#747982]">EPHEMERAL SESSION</span>
          </div>

          <div className="space-y-2.5">
            {candidates.slice(1).map((item, idx) => {
              const realIdx = idx + 1;
              return (
                <div
                  key={realIdx}
                  className="p-3.5 rounded bg-[#17191D] border border-[#343840] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="text-[#78B69A]">{item.strengthLabel}</span>
                      <span className="text-[#747982]">• ~{item.entropyBits} bits</span>
                    </div>
                    <p className="font-mono text-sm font-semibold text-[#F2F2F3] truncate select-all">
                      {revealPasswords ? item.value : '•'.repeat(Math.min(item.value.length, 24))}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopy(realIdx, item.value)}
                    className={`h-9 px-3.5 rounded border text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${item.copied
                      ? 'bg-[#78B69A]/15 border-[#78B69A] text-[#78B69A]'
                      : 'border-[#343840] bg-[#1D2025] hover:bg-[#24272D] text-[#F2F2F3]'
                      }`}
                  >
                    {item.copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{item.copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded bg-[#101114] border border-[#343840] text-xs text-[#747982]">
            Generated credentials exist only in local browser memory and are never saved in scan history or sent to AI services.
          </div>
        </div>
      </div>
    </div>
  );
};

export default PasswordGenerator;
