import React, { useState } from 'react';
import { Lock, RefreshCw, ArrowRight, ShieldAlert } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { analyzeSecretsInText } from '../services/securityEngine/secretDetector';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import type { ScanRecord } from '../firebase/scanService';
import { SecurityResultCard } from '../components/common/SecurityResultCard';
import { SecretDetectorIllustration } from '../components/illustrations/CyberIllustrations';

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

  const samples = [
    {
      label: 'Synthetic .env Config Leak',
      text: `VITE_APP_NAME=DemoApp\nAWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE\nDB_URI=postgres://admin:SuperSecretPass99@db.example.internal:5432/prod`,
    },
    {
      label: 'Clean Environment Template',
      text: `VITE_FIREBASE_API_KEY=your_firebase_api_key\nVITE_FIREBASE_PROJECT_ID=your_project_id\nNODE_ENV=production`,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6 text-left">
      <div className="cs-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="p-3 rounded-2xl bg-[#EFF6F0] border border-[#DDECE1] w-fit shrink-0">
          <SecretDetectorIllustration className="w-12 h-12" />
        </div>
        <div className="space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#D65C5C]">
            100% Local Secret Scanning
          </span>
          <h2 className="font-display text-3xl font-bold text-[#202A24] tracking-tight">
            API Key &amp; Secret Detector
          </h2>
          <p className="text-sm text-[#68736C] max-w-2xl leading-relaxed">
            Scans pasted code, .env files, and configs for API keys, access tokens, private key headers, database connection URIs, JWTs, and credential assignments.
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#EFF6F0] border border-[#DDECE1] flex items-center gap-2.5 text-xs sm:text-sm text-[#202A24]">
        <Lock className="h-4 w-4 text-[#477B60] shrink-0" />
        <span>
          Raw detected secrets are NEVER transmitted to Gemini AI and NEVER saved in Firestore scan history. Only masked examples and line locations are displayed.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-6">
          <form onSubmit={handleSubmit} className="cs-card rounded-2xl p-6 space-y-4">
            <label htmlFor="secret-detector-input" className="block text-sm font-semibold text-[#202A24]">
              Code Snippet or Configuration Text
            </label>

            <textarea
              id="secret-detector-input"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              rows={9}
              placeholder="Paste .env content, JSON config, or source code..."
              className="w-full p-3.5 rounded-xl border border-[#E3E9E3] bg-white text-[#202A24] text-xs sm:text-sm font-mono leading-relaxed placeholder:text-[#68736C]/70"
            />

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setCodeInput('');
                  setResult(null);
                  setSavedRecord(null);
                }}
                className="h-10 px-4 rounded-xl border border-[#E3E9E3] bg-white text-xs sm:text-sm font-semibold text-[#68736C] hover:text-[#202A24] hover:bg-[#F0F5F0] flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Clear
              </button>

              <button
                type="submit"
                className="h-11 px-5 bg-[#477B60] hover:bg-[#3A664F] text-white text-sm font-semibold rounded-xl transition-colors shadow-cs-tactile flex items-center gap-2 cursor-pointer"
              >
                <span>Scan for Secrets</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
              Synthetic Test Snippets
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
                  className="p-3.5 rounded-xl border border-[#E3E9E3] bg-white hover:border-[#477B60]/50 hover:bg-[#EFF6F0]/60 text-left transition-colors cursor-pointer space-y-1"
                >
                  <p className="text-xs sm:text-sm font-semibold text-[#202A24]">{s.label}</p>
                  <p className="text-xs font-mono text-[#68736C] truncate">
                    {s.text.split('\n')[0]}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {result && result.findings.length > 0 && (
            <div className="p-4 rounded-xl bg-[#FDF0F0] border border-[#D65C5C]/35 flex items-start gap-2.5 text-xs sm:text-sm text-[#202A24]">
              <ShieldAlert className="h-4 w-4 text-[#D65C5C] shrink-0 mt-0.5" />
              <span>
                If any detected credential is real and was committed or shared, revoke and rotate it immediately at the issuing provider.
              </span>
            </div>
          )}
        </div>

        <div className="lg:col-span-6">
          {result ? (
            <SecurityResultCard result={result} savedRecord={savedRecord} allowAiExplain={false} />
          ) : (
            <div className="cs-card border-dashed rounded-2xl p-10 text-center space-y-3">
              <SecretDetectorIllustration className="w-14 h-14 mx-auto" />
              <h3 className="font-display text-base font-bold text-[#202A24]">
                Awaiting Code or Config
              </h3>
              <p className="text-sm text-[#68736C] max-w-sm mx-auto leading-relaxed">
                Paste text to locate hardcoded keys, tokens, or private key blocks with masked examples and line numbers.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SecretDetector;
