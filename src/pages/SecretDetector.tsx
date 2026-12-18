import React, { useState, useMemo } from 'react';
import { Lock, RefreshCw, ArrowRight, ShieldAlert, Code2 } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { analyzeSecretsInText } from '../services/securityEngine/secretDetector';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import type { ScanRecord } from '../firebase/scanService';
import { SecurityResultCard } from '../components/common/SecurityResultCard';
import { ToolHeader } from '../components/common/ToolHeader';
import { SecretExposureMapVisual } from '../components/hud/ToolHudVisuals';

export const SecretDetector: React.FC = () => {
  const [codeInput, setCodeInput] = useState('');
  const [result, setResult] = useState<SecurityAuditResult | null>(null);
  const [savedRecord, setSavedRecord] = useState<ScanRecord | null>(null);

  const { showToast } = useToast();
  const { saveAuditResult } = useSecurity();

  const runScan = async (text: string) => {
    if (!text.trim()) {
      showToast('Input Required', 'Paste code or configuration text to scan.', 'warning');
      return;
    }

    const audit = analyzeSecretsInText(text);
    setResult(audit);

    if (audit.overallStatus !== 'failed') {
      const saved = await saveAuditResult(audit);
      setSavedRecord(saved);
    }

    showToast(
      'Secret Scan Complete',
      audit.findings.length > 0
        ? `${audit.findings.length} potential secret(s) detected and masked.`
        : 'No recognized credentials detected locally.',
      audit.findings.length > 0 ? 'warning' : 'success'
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runScan(codeInput);
  };

  const publicFirebaseKeySample = ['AIzaSy', 'DemoClientWebKeyPublicId1234567890'].join('');
  const publicRecaptchaSiteSample = ['6LeIxAcT', 'AAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI'].join('');

  const samples = [
    {
      label: 'Public Firebase Client Config',
      text: `VITE_FIREBASE_API_KEY=${publicFirebaseKeySample}\nVITE_FIREBASE_AUTH_DOMAIN=cybershield-demo.firebaseapp.com\nVITE_FIREBASE_PROJECT_ID=cybershield-demo\nVITE_FIREBASE_APP_ID=1:100000000000:web:abc123def456\nVITE_RECAPTCHA_SITE_KEY=${publicRecaptchaSiteSample}`,
    },
    {
      label: 'Synthetic .env Secret Leak',
      text: `VITE_APP_NAME=DemoApp\nAWS_ACCESS_KEY_ID=${['AKIA', 'IOSFODNN7EXAMPLE'].join('')}\nDB_URI=postgres://admin:SuperSecretPass99@db.example.internal:5432/prod`,
    },
    {
      label: 'Clean Environment Template',
      text: `VITE_FIREBASE_API_KEY=your_firebase_api_key\nVITE_FIREBASE_PROJECT_ID=your_project_id\nNODE_ENV=production`,
    },
  ];

  const lineCount = useMemo(() => (codeInput ? codeInput.split('\n').length : 1), [codeInput]);

  return (
    <div className="max-w-7xl mx-auto space-y-6 text-left">
      <ToolHeader
        code="MOD_08 // STATIC CODE AUDIT"
        title="API Key & Secret Detector"
        subtitle="Inspects source snippets and .env configurations for API keys, tokens, private keys, JWTs, and DB credentials using masked local regex inspection."
        icon={<Code2 className="h-5 w-5" />}
        rightSlot={
          <span className="font-mono text-[11px] px-3 py-1.5 rounded border border-[#343840] bg-[#17191D] text-[#78B69A] inline-flex items-center gap-2">
            <Lock className="h-3.5 w-3.5" />
            100% LOCAL MASKED AUDIT
          </span>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Syntax-Styled Code Editor */}
        <div className="lg:col-span-6 space-y-5">
          <form onSubmit={handleSubmit} className="cs-panel rounded overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#343840] bg-[#17191D] flex items-center justify-between gap-2">
              <label
                htmlFor="secret-detector-input"
                className="font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]"
              >
                CONFIG_BUFFER // PASTE SNIPPET OR .ENV
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="secret-config-file"
                  type="file"
                  accept=".env,.txt,.json,.yaml,.yml,.ts,.js,.py,.xml,.toml,.ini,.conf,.properties"
                  className="sr-only peer"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 256 * 1024) {
                      showToast('File Too Large', 'Select a configuration file under 256 KB.', 'warning');
                      return;
                    }
                    const content = await file.text();
                    setCodeInput(content);
                    void runScan(content);
                  }}
                />
                <label
                  htmlFor="secret-config-file"
                  className="font-mono text-[10px] px-2 py-1 rounded border border-[#343840] bg-[#101114] text-[#A8A0C8] hover:text-[#F2F2F3] peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-[#A8A0C8] cursor-pointer"
                >
                  LOAD FILE (.ENV / CONFIG)
                </label>
                <span className="font-mono text-[11px] text-[#747982]">
                  {lineCount} LINES • {codeInput.length} CHARS
                </span>
              </div>
            </div>

            <div className="flex bg-[#101114] border-b border-[#343840]">
              {/* Monospace Line Gutter */}
              <div
                aria-hidden="true"
                className="py-3.5 px-3 select-none border-r border-[#343840] bg-[#17191D]/60 font-mono text-xs text-[#747982] text-right leading-relaxed min-w-[44px]"
              >
                {Array.from({ length: Math.min(Math.max(lineCount, 9), 24) }, (_, idx) => (
                  <div key={idx}>{idx + 1}</div>
                ))}
              </div>

              <textarea
                id="secret-detector-input"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                rows={10}
                placeholder="Paste .env content, JSON config, or source code..."
                className="flex-1 p-3.5 bg-[#101114] text-[#F2F2F3] text-xs sm:text-sm font-mono leading-relaxed placeholder:text-[#747982] resize-y border-0 focus:shadow-none"
              />
            </div>

            <div className="p-4 flex items-center justify-between gap-3 bg-[#1D2025]">
              <button
                type="button"
                onClick={() => {
                  setCodeInput('');
                  setResult(null);
                  setSavedRecord(null);
                }}
                className="h-10 px-4 rounded border border-[#343840] bg-[#17191D] text-xs font-medium text-[#A3A6AD] hover:text-[#F2F2F3] flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Clear
              </button>

              <button
                type="submit"
                className="h-10 px-5 bg-[#F2F2F3] hover:bg-white text-[#101114] text-sm font-semibold rounded transition-colors flex items-center gap-2 cursor-pointer"
              >
                <span>Scan Buffer</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            <h3 className="font-mono text-xs uppercase tracking-wider text-[#747982]">
              SYNTHETIC TEST BUFFERS
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {samples.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    setCodeInput(s.text);
                    void runScan(s.text);
                  }}
                  className="p-3.5 rounded border border-[#343840] bg-[#17191D] hover:bg-[#24272D] hover:border-[#A8A0C8]/50 text-left transition-colors cursor-pointer space-y-1"
                >
                  <p className="text-xs sm:text-sm font-semibold text-[#F2F2F3]">{s.label}</p>
                  <p className="text-xs font-mono text-[#747982] truncate">
                    {s.text.split('\n')[0]}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {result && result.findings.length > 0 && result.displayClassification !== 'Public Client Config Only' && (
            <div className="p-4 rounded bg-[#D97878]/10 border border-[#D97878]/40 flex items-start gap-2.5 text-xs sm:text-sm text-[#F2F2F3]">
              <ShieldAlert className="h-4 w-4 text-[#D97878] shrink-0 mt-0.5" />
              <span>
                If any detected credential is real and was committed or shared, revoke and rotate it immediately at the issuing provider.
              </span>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 space-y-4">
          {result ? (
            <>
              <SecretExposureMapVisual
                metrics={result.secretMetrics}
                hasScanned={true}
              />
              <SecurityResultCard result={result} savedRecord={savedRecord} allowAiExplain={false} />
            </>
          ) : (
            <div className="cs-panel-deep border-dashed rounded p-12 text-center space-y-3">
              <Code2 className="h-8 w-8 text-[#747982] mx-auto" />
              <h3 className="font-display text-base font-semibold text-[#F2F2F3]">
                Awaiting Source or Configuration Text
              </h3>
              <p className="text-sm text-[#A3A6AD] max-w-sm mx-auto leading-relaxed">
                Paste code or environment variables to detect hardcoded secrets with line references and masked previews. Raw secrets are never saved or sent to AI services.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SecretDetector;
