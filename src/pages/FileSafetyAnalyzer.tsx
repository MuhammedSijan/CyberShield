import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud, RefreshCw, FileText, Lock
} from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { StepProgressScanner } from '../components/common/StepProgressScanner';
import { analyzeFileSafety } from '../services/securityEngine/fileAnalyzer';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import { SecurityResultCard } from '../components/common/SecurityResultCard';

export const FileSafetyAnalyzer: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [tempFileEval, setTempFileEval] = useState<{ file: File; result: SecurityAuditResult } | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [result, setResult] = useState<SecurityAuditResult | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const { showToast } = useToast();
  const { addScan } = useSecurity();

  const handleFileAnalyze = async (file: File) => {
    setIsScanning(true);
    setResult(null);
    setShowResults(false);
    setSelectedFile(file);

    try {
      const auditResult = await analyzeFileSafety(file);
      setTempFileEval({ file, result: auditResult });
    } catch (err: any) {
      setIsScanning(false);
      console.error("File analysis failed:", err);
      showToast('Analysis Error', err.message || 'Failed to inspect file payload.', 'danger');
    }
  };

  const handleScanComplete = () => {
    if (!tempFileEval) return;
    const { file, result: auditResult } = tempFileEval;

    setResult(auditResult);
    setIsScanning(false);
    setShowResults(true);

    let contextRiskLevel: 'Safe' | 'Suspicious' | 'Danger' = 'Safe';
    if (auditResult.riskLevel === 'High risk' || auditResult.riskLevel === 'Confirmed malicious') {
      contextRiskLevel = 'Danger';
    } else if (auditResult.riskLevel === 'Suspicious') {
      contextRiskLevel = 'Suspicious';
    }

    addScan(
      'file',
      file.name,
      `${auditResult.riskLevel} (${auditResult.riskScore}/100)`,
      auditResult.riskScore,
      contextRiskLevel
    );

    showToast('File Scan Completed', 'File structure, magic bytes, and SHA-256 hash evaluated locally.', 'success');
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const onDragLeave = () => {
    setDragOver(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileAnalyze(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileAnalyze(e.target.files[0]);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 py-4 text-left">
      {/* HEADER */}
      <div className="border-b border-slate-200 dark:border-[#27354D] pb-6 space-y-1.5">
        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
          <FileText className="h-3.5 w-3.5" />
          <span>Local File Auditor</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FC] tracking-tight">
          File & PDF Safety Analyzer
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#A7B3C8] max-w-2xl leading-relaxed">
          Inspect file signatures, magic headers, disguised executables, active PDF actions (/Launch, /JS, /EmbeddedFiles), and calculate SHA-256 integrity checksums entirely inside your browser.
        </p>
      </div>

      {/* PRIVACY BADGE */}
      <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/30 flex items-start gap-3">
        <Lock className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <div className="text-xs text-slate-700 dark:text-[#A7B3C8] leading-relaxed">
          <strong className="text-slate-900 dark:text-[#F5F7FC]">Zero File Upload:</strong> Files are read strictly in local browser memory via File and Web Cryptography APIs. File payload contents never leave your workstation.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* FILE UPLOAD DROPZONE (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            className={`border-2 border-dashed rounded-2xl p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all min-h-[280px] ${
              dragOver
                ? 'border-primary bg-primary/5'
                : 'border-slate-300 dark:border-[#27354D] hover:border-primary bg-white dark:bg-[#111A2E] shadow-xs'
            }`}
          >
            <input
              type="file"
              onChange={handleFileChange}
              className="hidden"
              id="file-analyzer-input"
            />
            <label htmlFor="file-analyzer-input" className="cursor-pointer flex flex-col items-center">
              <div className="p-4 bg-slate-50 dark:bg-[#172238] rounded-full mb-3 text-primary border border-slate-200 dark:border-[#27354D]">
                <UploadCloud className="h-8 w-8" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-[#F5F7FC] text-sm">
                Drag and Drop File Here
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#A7B3C8] mt-1 max-w-[280px] leading-relaxed">
                Accepts PDF documents, executables, archives, and media up to 100 MB.
              </p>
              {selectedFile && (
                <span className="mt-3 px-3 py-1 bg-primary/10 border border-primary/30 text-primary text-xs font-mono rounded-lg">
                  Selected: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </span>
              )}
              <span className="mt-4 px-4 py-2 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-xl transition-all shadow-xs inline-block">
                Choose Local File
              </span>
            </label>
          </div>

          <div className="flex justify-between items-center text-xs text-slate-500 dark:text-[#A7B3C8]">
            <span>Evaluated in memory client-side</span>
            {selectedFile && (
              <button
                onClick={() => {
                  setSelectedFile(null);
                  setResult(null);
                  setShowResults(false);
                }}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-[#F5F7FC] flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" /> Clear current file
              </button>
            )}
          </div>
        </div>

        {/* RESULTS PANEL (5 cols) */}
        <div className="lg:col-span-5">
          <AnimatePresence mode="wait">
            {isScanning && (
              <StepProgressScanner onComplete={handleScanComplete} />
            )}

            {!isScanning && !showResults && (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="bg-white dark:bg-[#111A2E] border border-dashed border-slate-200 dark:border-[#27354D] rounded-2xl p-8 text-center space-y-3 py-16"
              >
                <div className="p-3.5 bg-slate-100 dark:bg-[#172238] rounded-full w-fit mx-auto text-slate-400">
                  <FileText className="h-7 w-7" />
                </div>
                <h3 className="font-bold text-sm text-slate-800 dark:text-[#F5F7FC]">
                  Awaiting File
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#A7B3C8] max-w-xs mx-auto leading-relaxed">
                  Drop a file to inspect magic bytes, detect disguised binaries, and parse PDF structural tokens.
                </p>
              </motion.div>
            )}

            {!isScanning && showResults && result && (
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

export default FileSafetyAnalyzer;
