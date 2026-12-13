import React, { useState } from 'react';
import { UploadCloud, RefreshCw, Lock, Loader2, Copy } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { analyzeFileSafety } from '../services/securityEngine/fileAnalyzer';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import type { AiExplanationResult } from '../services/ai/aiTypes';
import type { ScanRecord } from '../firebase/scanService';
import { aiService } from '../services/ai/aiService';
import { SecurityResultCard } from '../components/common/SecurityResultCard';
import { FileIllustration } from '../components/illustrations/CyberIllustrations';

export const FileSafetyAnalyzer: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [result, setResult] = useState<SecurityAuditResult | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiExplanationResult | null>(null);
  const [savedRecord, setSavedRecord] = useState<ScanRecord | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const { showToast } = useToast();
  const { saveAuditResult, setSelectedScanForAi } = useSecurity();

  const inspectFile = async (file: File) => {
    setSelectedFile(file);
    setIsAnalyzing(true);
    setAiLoading(true);
    setAiExplanation(null);
    setSavedRecord(null);

    try {
      const localAudit = await analyzeFileSafety(file);
      setResult(localAudit);
      setIsAnalyzing(false);

      if (localAudit.overallStatus === 'failed') {
        setAiLoading(false);
        return;
      }

      const raw = (localAudit.rawDetails || {}) as Record<string, unknown>;
      const sha256Hash = String(raw.sha256Hash || '');

      const { audit: enrichedAudit, aiExplanation: explanation } = await aiService.enrichFileAudit(
        {
          name: file.name,
          extension: String(raw.declaredExtension || ''),
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          hash: sha256Hash,
        },
        localAudit
      );
      setResult(enrichedAudit);
      setAiExplanation(explanation);
      setAiLoading(false);

      const saved = await saveAuditResult(enrichedAudit, explanation.summary);
      setSavedRecord(saved);
      setSelectedScanForAi(saved);

      showToast('File Audit Complete', `Assessment: ${enrichedAudit.riskLevel}`, 'success');
    } catch (err: unknown) {
      setIsAnalyzing(false);
      setAiLoading(false);
      const msg = err instanceof Error ? err.message : 'Unable to inspect file.';
      showToast('File Inspection Error', msg, 'danger');
    }
  };

  const sha256 = result?.rawDetails?.sha256Hash ? String(result.rawDetails.sha256Hash) : null;

  return (
    <div className="max-w-6xl mx-auto space-y-6 text-left">
      <div className="cs-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="p-3 rounded-2xl bg-[#EFF6F0] border border-[#DDECE1] w-fit shrink-0">
          <FileIllustration className="w-12 h-12" />
        </div>
        <div className="space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#31845B]">
            Hash &amp; Binary Forensics
          </span>
          <h2 className="font-display text-3xl font-bold text-[#202A24] tracking-tight">
            File Safety Analyzer
          </h2>
          <p className="text-sm text-[#68736C] max-w-2xl leading-relaxed">
            Computes SHA-256 checksums via Web Crypto API, checks magic bytes, MIME mismatches, double extensions, PDF structural tokens, and queries VirusTotal by hash only.
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#EFF6F0] border border-[#DDECE1] flex items-center gap-2.5 text-xs sm:text-sm text-[#202A24]">
        <Lock className="h-4 w-4 text-[#477B60] shrink-0" />
        <span>
          Private files are never uploaded externally. Only the computed SHA-256 hash and basic metadata are used for VirusTotal lookup. Unknown files are never marked safe automatically.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void inspectFile(file);
            }}
            className={`border-2 border-dashed rounded-2xl p-10 flex flex-col items-center justify-center text-center transition-colors min-h-[260px] ${
              dragOver
                ? 'border-[#477B60] bg-[#EFF6F0]'
                : 'border-[#E3E9E3] hover:border-[#477B60] bg-white'
            }`}
          >
            <input
              id="file-safety-input"
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void inspectFile(file);
              }}
              className="hidden"
            />
            <label htmlFor="file-safety-input" className="cursor-pointer flex flex-col items-center">
              <div className="p-3.5 rounded-2xl bg-[#EFF6F0] text-[#477B60] mb-3 border border-[#DDECE1]">
                {isAnalyzing ? <Loader2 className="h-7 w-7 animate-spin" /> : <UploadCloud className="h-7 w-7" />}
              </div>
              <span className="font-display text-base font-bold text-[#202A24]">
                {isAnalyzing ? 'Computing SHA-256 & Inspecting Headers...' : 'Drop a file here or click to select'}
              </span>
              <span className="text-xs sm:text-sm text-[#68736C] mt-1.5 max-w-xs">
                Supports PDFs, executables, archives, images, and documents up to 100 MB.
              </span>
              {selectedFile && (
                <span className="mt-3 px-3 py-1 rounded-full bg-[#EFF6F0] border border-[#DDECE1] text-[#477B60] text-xs font-mono">
                  {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </span>
              )}
            </label>
          </div>

          {sha256 && (
            <div className="cs-card rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
                  Local SHA-256 Digest
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(sha256);
                    showToast('Copied', 'SHA-256 hash copied.', 'success');
                  }}
                  className="text-xs text-[#477B60] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>
              <p className="font-mono text-xs text-[#202A24] break-all">{sha256}</p>
            </div>
          )}

          {selectedFile && (
            <button
              type="button"
              onClick={() => {
                setSelectedFile(null);
                setResult(null);
                setAiExplanation(null);
                setSavedRecord(null);
              }}
              className="text-xs sm:text-sm font-medium text-[#68736C] hover:text-[#202A24] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Clear selected file
            </button>
          )}
        </div>

        <div className="lg:col-span-6">
          {result ? (
            <SecurityResultCard
              result={result}
              aiExplanation={aiExplanation}
              aiLoading={aiLoading}
              savedRecord={savedRecord}
            />
          ) : (
            <div className="cs-card border-dashed rounded-2xl p-10 text-center space-y-3">
              <FileIllustration className="w-14 h-14 mx-auto" />
              <h3 className="font-display text-base font-bold text-[#202A24]">Awaiting File Selection</h3>
              <p className="text-sm text-[#68736C] max-w-sm mx-auto leading-relaxed">
                Select a file to verify its binary signature, double extensions, PDF actions, and VirusTotal hash reputation.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FileSafetyAnalyzer;
