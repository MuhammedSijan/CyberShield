import React, { useMemo, useState } from 'react';
import { UploadCloud, RefreshCw, Lock, Loader2, Copy, FileSearch } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { analyzeFileSafety, MAX_FILE_BYTES } from '../services/securityEngine/fileAnalyzer';
import { extractFileMetadata } from '../services/securityEngine/resultAdapters';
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
import { FileContainerHudVisual } from '../components/hud/ToolHudVisuals';

export const FileSafetyAnalyzer: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [consentStatus, setConsentStatus] = useState<ConsentStatus>('idle');
  const [consentError, setConsentError] = useState<string | null>(null);
  const [result, setResult] = useState<SecurityAuditResult | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiExplanationResult | null>(null);
  const [savedRecord, setSavedRecord] = useState<ScanRecord | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const { showToast } = useToast();
  const { saveAuditResult, setSelectedScanForAi } = useSecurity();

  const fileMetadata = useMemo(() => extractFileMetadata(result), [result]);

  const inspectFile = async (file: File) => {
    if (file.size > MAX_FILE_BYTES) {
      showToast(
        'File Exceeds 100 MB Limit',
        'Local browser inspection is capped at 100 MB to prevent memory exhaustion.',
        'warning'
      );
      return;
    }

    setSelectedFile(file);
    setIsAnalyzing(true);
    setConsentStatus('idle');
    setConsentError(null);
    setAiExplanation(null);
    setSavedRecord(null);

    try {
      const localAudit = await analyzeFileSafety(file);
      setResult(localAudit);
      setIsAnalyzing(false);

      if (localAudit.overallStatus === 'failed') {
        return;
      }

      const saved = await saveAuditResult(
        localAudit,
        `${localAudit.riskLevel} (${localAudit.riskScore}/100)`
      );
      setSavedRecord(saved);
      setSelectedScanForAi(saved);

      showToast(
        'Local File Audit Complete',
        `Assessment: ${localAudit.riskLevel}. External VirusTotal lookup awaits your consent.`,
        'success'
      );
    } catch (err: unknown) {
      setIsAnalyzing(false);
      const msg = err instanceof Error ? err.message : 'Unable to inspect file.';
      showToast('File Inspection Error', msg, 'danger');
    }
  };

  const handleAuthorizeExternalHashLookup = async () => {
    if (!result || !selectedFile || !fileMetadata.sha256) return;
    setConsentStatus('loading');
    setConsentError(null);
    try {
      const { audit: enrichedAudit, aiExplanation: explanation } = await aiService.enrichFileAudit(
        {
          name: selectedFile.name,
          extension: fileMetadata.extension === 'none' ? '' : fileMetadata.extension,
          mimeType: fileMetadata.mimeType,
          size: fileMetadata.fileSize || selectedFile.size,
          hash: fileMetadata.sha256,
        },
        result
      );
      setResult(enrichedAudit);
      setAiExplanation(explanation);
      setConsentStatus('completed');

      const saved = await saveAuditResult(enrichedAudit, explanation.summary);
      setSavedRecord(saved);
      setSelectedScanForAi(saved);
    } catch (err: unknown) {
      setConsentStatus('error');
      setConsentError(err instanceof Error ? err.message : 'External hash lookup failed.');
    }
  };

  const sha256 = fileMetadata.sha256;

  return (
    <div className="max-w-7xl mx-auto space-y-6 text-left">
      <ToolHeader
        code="MOD_05 // BINARY & HASH FORENSICS"
        title="File Safety Analyzer"
        subtitle="Computes Web Crypto SHA-256 digests, checks magic-byte signatures, double extensions, PDF tokens, and queries VirusTotal by hash only."
        icon={<FileSearch className="h-5 w-5" />}
        rightSlot={
          <span className="font-mono text-[11px] px-3 py-1.5 rounded border border-[#343840] bg-[#17191D] text-[#A8A0C8] inline-flex items-center gap-2">
            <Lock className="h-3.5 w-3.5" />
            HASH-ONLY LOOKUP
          </span>
        }
      />

      {/* Upload Drop Bay */}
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
        className={`cs-hud-frame rounded p-8 flex flex-col items-center justify-center text-center transition-colors ${dragOver ? 'border-[#A8A0C8] bg-[#24272D]' : 'border-[#343840]'
          }`}
      >
        <input
          id="file-safety-input"
          type="file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void inspectFile(file);
          }}
          className="sr-only peer"
        />
        <label
          htmlFor="file-safety-input"
          className="cursor-pointer flex flex-col items-center peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-[#A8A0C8]/70 rounded p-2"
        >
          <div className="h-12 w-12 rounded border border-[#343840] bg-[#1D2025] text-[#A8A0C8] flex items-center justify-center mb-3">
            {isAnalyzing ? <Loader2 className="h-6 w-6 animate-spin" /> : <UploadCloud className="h-6 w-6" />}
          </div>
          <span className="font-display text-base font-semibold text-[#F2F2F3]">
            {isAnalyzing ? 'Computing SHA-256 & Inspecting Binary Headers...' : 'Drop a suspect file here or click to select'}
          </span>
          <span className="text-xs text-[#A3A6AD] mt-1 max-w-md">
            Private file bytes never leave your browser. Unknown files are never automatically classified as safe.
          </span>
        </label>

        {selectedFile && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <span className="px-3 py-1 rounded bg-[#101114] border border-[#343840] font-mono text-xs text-[#F2F2F3]">
              {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedFile(null);
                setResult(null);
                setConsentStatus('idle');
                setConsentError(null);
                setAiExplanation(null);
                setSavedRecord(null);
              }}
              className="font-mono text-xs text-[#747982] hover:text-[#F2F2F3] flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" /> CLEAR
            </button>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-[#343840]/80 flex flex-wrap items-center justify-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#747982] mr-1">
            SYNTHETIC SAMPLES:
          </span>
          {[
            {
              label: 'Benign Text Note (.txt)',
              name: 'meeting-notes.txt',
              type: 'text/plain',
              content: 'Quarterly security review agenda — no executable payload.',
            },
            {
              label: 'Active PDF Token (.pdf)',
              name: 'invoice-action-stub.pdf',
              type: 'application/pdf',
              content: '%PDF-1.4\n1 0 obj << /OpenAction 2 0 R /JS (app.alert) >> endobj',
            },
            {
              label: 'Executable Mismatch (.pdf.exe)',
              name: 'document_preview.pdf.exe',
              type: 'application/octet-stream',
              content: 'MZ\x90\x00Harmless synthetic PE header test fixture',
            },
          ].map((sample) => (
            <button
              key={sample.label}
              type="button"
              disabled={isAnalyzing}
              onClick={() => {
                const file = new File([sample.content], sample.name, { type: sample.type });
                void inspectFile(file);
              }}
              className="px-3 py-1 rounded border border-[#343840] bg-[#17191D] hover:border-[#A8A0C8]/50 hover:bg-[#24272D] text-xs font-medium text-[#A3A6AD] hover:text-[#F2F2F3] transition-colors cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {/* Binary Telemetry Metadata Matrix + SHA-256 */}
      {result && selectedFile && (
        <div className="cs-panel rounded p-5 space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded bg-[#17191D] border border-[#343840] space-y-0.5">
              <span className="font-mono text-[10px] uppercase text-[#747982] block">DECLARED EXTENSION</span>
              <span className="font-mono text-sm font-semibold text-[#F2F2F3]">
                {fileMetadata.extension}
              </span>
            </div>
            <div className="p-3.5 rounded bg-[#17191D] border border-[#343840] space-y-0.5">
              <span className="font-mono text-[10px] uppercase text-[#747982] block">DETECTED FORMAT</span>
              <span className="font-mono text-sm font-semibold text-[#A8A0C8]">
                {fileMetadata.magicFormat}
              </span>
            </div>
            <div className="p-3.5 rounded bg-[#17191D] border border-[#343840] space-y-0.5">
              <span className="font-mono text-[10px] uppercase text-[#747982] block">MIME TYPE</span>
              <span className="font-mono text-xs font-medium text-[#F2F2F3] break-all">
                {fileMetadata.mimeType}
              </span>
            </div>
            <div className="p-3.5 rounded bg-[#17191D] border border-[#343840] space-y-0.5">
              <span className="font-mono text-[10px] uppercase text-[#747982] block">BYTE SIZE</span>
              <span className="font-mono text-sm font-semibold text-[#F2F2F3]">
                {(fileMetadata.fileSize || selectedFile.size).toLocaleString()} bytes
              </span>
            </div>
          </div>

          {sha256 && (
            <div className="p-3.5 rounded bg-[#101114] border border-[#343840] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#747982]">
                  SHA-256 CHECKSUM (WEB CRYPTO)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(sha256);
                    showToast('Copied', 'SHA-256 digest copied.', 'success');
                  }}
                  className="font-mono text-xs text-[#A8A0C8] hover:text-[#F2F2F3] flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="h-3 w-3" /> COPY
                </button>
              </div>
              <p className="font-mono text-xs text-[#F2F2F3] break-all">{sha256}</p>
            </div>
          )}
        </div>
      )}

      {result ? (
        <div className="space-y-4">
          {sha256 && result.overallStatus !== 'failed' && (
            <ExternalProcessingConsent
              title="Query VirusTotal & ShieldAI for SHA-256 Hash"
              description="Local binary checks are complete. Authorize sending only the computed SHA-256 digest and anonymized container metadata to VirusTotal and Gemini."
              recipientLabel="VirusTotal File Hash API & ShieldAI"
              transmittedItems={[
                `SHA-256 digest: ${sha256}`,
                `Anonymized label: artifact.${fileMetadata.extension === 'none' ? 'bin' : fileMetadata.extension}`,
                `MIME type & byte size (${(fileMetadata.fileSize || selectedFile?.size || 0).toLocaleString()} bytes)`,
                'Never uploads raw file contents or original filename',
              ]}
              sanitizedPreview={JSON.stringify(
                {
                  sha256,
                  label: `artifact.${fileMetadata.extension === 'none' ? 'bin' : fileMetadata.extension}`,
                  mimeType: fileMetadata.mimeType,
                  sizeBytes: fileMetadata.fileSize || selectedFile?.size || 0,
                },
                null,
                2
              )}
              caveatNote="An unknown SHA-256 hash means no prior VirusTotal report exists; it never proves a file is safe."
              status={consentStatus}
              primaryActionLabel="Check SHA-256 Reputation"
              errorMessage={consentError}
              onAuthorize={() => void handleAuthorizeExternalHashLookup()}
              onDecline={() => setConsentStatus('declined')}
            />
          )}

          <FileContainerHudVisual
            sha256={sha256 || undefined}
            magicFormat={fileMetadata.magicFormat}
            archiveInspected={fileMetadata.archiveInspected}
            archiveEntryCount={fileMetadata.archiveEntryCount}
          />
          <SecurityResultCard
            result={result}
            aiExplanation={aiExplanation}
            aiLoading={consentStatus === 'loading'}
            savedRecord={savedRecord}
          />
        </div>
      ) : (
        <div className="cs-panel-deep border-dashed rounded p-10 text-center space-y-2.5">
          <FileSearch className="h-8 w-8 text-[#747982] mx-auto" />
          <h3 className="font-display text-base font-semibold text-[#F2F2F3]">
            Awaiting File Selection
          </h3>
          <p className="text-sm text-[#A3A6AD] max-w-md mx-auto">
            Supports executables, PDFs, archives, images, and documents up to 100 MB. An absence of known VirusTotal matches never implies a file is safe.
          </p>
        </div>
      )}
    </div>
  );
};

export default FileSafetyAnalyzer;
