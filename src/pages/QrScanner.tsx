import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  QrCode, UploadCloud, Camera, RefreshCw,
  ExternalLink, VideoOff
} from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import { StepProgressScanner } from '../components/common/StepProgressScanner';
import {
  decodeQrFromFile,
  decodeQrFromImageData,
  analyzeQrSafety
} from '../services/securityEngine/qrScanner';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import { SecurityResultCard } from '../components/common/SecurityResultCard';

export const QrScanner: React.FC = () => {
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [tempPayload, setTempPayload] = useState<string | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [result, setResult] = useState<SecurityAuditResult | null>(null);
  const [decodedContent, setDecodedContent] = useState<string | null>(null);

  // Camera stream state
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const { showToast } = useToast();
  const { addScan } = useSecurity();

  // Test sample barcodes
  const samplePayloads = [
    { label: 'Official Google Portal (Clean Link)', content: 'https://google.com' },
    { label: 'Phishing Brand Redirection', content: 'http://paypaI-security.com/verify-account' },
    { label: 'Corporate Wi-Fi Profile', content: 'WIFI:S:CyberShield_Guest;T:WPA;P:SecureKey99!;;' },
    { label: 'Cryptocurrency Wallet Address', content: 'ethereum:0x71C7656EC7ab88b098defB751B7401B5f6d8976F' }
  ];

  // Stop camera on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not supported by your current browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setIsCameraActive(true);
      requestAnimationFrame(scanCameraFrame);
    } catch (err: any) {
      console.error('Camera access error:', err);
      setCameraError('Camera permission denied or camera not available.');
      setIsCameraActive(false);
    }
  };

  const scanCameraFrame = () => {
    if (!videoRef.current || !canvasRef.current || !isCameraActive) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = decodeQrFromImageData(imageData);
        if (decoded) {
          stopCamera();
          triggerEvaluation(decoded, 'Live Camera Capture');
          return;
        }
      }
    }

    animationFrameRef.current = requestAnimationFrame(scanCameraFrame);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFileName(file.name);
      stopCamera();

      const decoded = await decodeQrFromFile(file);
      if (!decoded) {
        showToast('Decode Unsuccessful', 'No clear QR barcode could be decoded from this image file.', 'warning');
        return;
      }

      triggerEvaluation(decoded, file.name);
    }
  };

  const triggerEvaluation = (content: string, source: string) => {
    setSelectedFileName(source);
    setTempPayload(content);
    setIsScanning(true);
    setResult(null);
    setShowResults(false);
  };

  const handleScanComplete = () => {
    if (!tempPayload) return;

    const auditResult = analyzeQrSafety(tempPayload);
    setResult(auditResult);
    setDecodedContent(tempPayload);
    setIsScanning(false);
    setShowResults(true);

    let contextRiskLevel: 'Safe' | 'Suspicious' | 'Danger' = 'Safe';
    if (auditResult.riskLevel === 'High risk' || auditResult.riskLevel === 'Confirmed malicious') {
      contextRiskLevel = 'Danger';
    } else if (auditResult.riskLevel === 'Suspicious') {
      contextRiskLevel = 'Suspicious';
    }

    addScan(
      'qr',
      auditResult.inputSummary,
      `${auditResult.riskLevel} (${auditResult.riskScore}/100)`,
      auditResult.riskScore,
      contextRiskLevel
    );

    showToast('QR Evaluated', 'Optical matrix decoded and analyzed.', 'success');
  };

  const handleReset = () => {
    stopCamera();
    setSelectedFileName(null);
    setDecodedContent(null);
    setResult(null);
    setShowResults(false);
    setTempPayload(null);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 py-4 text-left">
      {/* HEADER */}
      <div className="border-b border-slate-200 dark:border-[#27354D] pb-6 space-y-1.5">
        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-900/60 text-violet-700 dark:text-violet-300 text-xs font-semibold">
          <QrCode className="h-3.5 w-3.5" />
          <span>Matrix Barcode Scanner</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FC] tracking-tight">
          QR Code Safety Scanner
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#A7B3C8] max-w-2xl leading-relaxed">
          Decode matrix barcodes from image files or camera feed. Analyzes destination URLs for typosquatting, unencrypted transport, and deceptive redirects before you open them.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* INPUT METHODS & SAMPLES (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FC]">
              Scan Image or Use Camera
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* File Uploader */}
              <label className="border-2 border-dashed border-slate-300 dark:border-[#27354D] hover:border-primary rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-50/50 dark:bg-[#172238]/40 transition-all min-h-[190px]">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <div className="p-3 bg-white dark:bg-[#111A2E] rounded-full mb-2 text-primary border border-slate-200 dark:border-[#27354D]">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <h3 className="font-semibold text-xs text-slate-900 dark:text-[#F5F7FC]">Upload QR Image</h3>
                <p className="text-[11px] text-slate-500 dark:text-[#A7B3C8] mt-1 max-w-[150px]">
                  Select PNG, JPG, or screenshot.
                </p>
                {selectedFileName && (
                  <span className="text-[10px] font-mono mt-3 px-2 py-0.5 bg-primary/10 border border-primary/20 text-primary rounded truncate max-w-[150px]">
                    {selectedFileName}
                  </span>
                )}
              </label>

              {/* Camera Scanner Viewport */}
              <div className="border border-slate-200 dark:border-[#27354D] rounded-2xl p-4 flex flex-col items-center justify-center text-center bg-slate-50/50 dark:bg-[#172238]/40 relative min-h-[190px]">
                {isCameraActive ? (
                  <div className="relative w-full h-[150px] flex items-center justify-center overflow-hidden rounded-xl bg-black">
                    <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                    <canvas ref={canvasRef} className="hidden" />
                    <div className="absolute inset-0 border-2 border-primary/60 border-dashed rounded-xl pointer-events-none animate-pulse" />
                    <button
                      onClick={stopCamera}
                      className="absolute bottom-2 px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold rounded-lg shadow-md cursor-pointer flex items-center gap-1"
                    >
                      <VideoOff className="h-3 w-3" /> Stop Camera
                    </button>
                  </div>
                ) : (
                  <>
                    <Camera className="h-7 w-7 text-primary mb-2" />
                    <h3 className="font-semibold text-xs text-slate-900 dark:text-[#F5F7FC]">Direct Camera Feed</h3>
                    <p className="text-[11px] text-slate-500 dark:text-[#A7B3C8] mt-1 max-w-[160px]">
                      Capture barcodes with your camera.
                    </p>
                    {cameraError && (
                      <p className="text-[10px] text-rose-500 mt-1 max-w-[180px] leading-tight">
                        {cameraError}
                      </p>
                    )}
                    <button
                      onClick={startCamera}
                      className="mt-3 px-3.5 py-1.5 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      Start Camera
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="flex justify-between items-center text-xs text-slate-500 dark:text-[#A7B3C8] pt-1">
              <span>Client-side optical decoding via jsQR</span>
              {(selectedFileName || decodedContent) && (
                <button
                  onClick={handleReset}
                  className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-[#F5F7FC] flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" /> Reset
                </button>
              )}
            </div>
          </div>

          {/* SAMPLES SECTION */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#A7B3C8]">
              Interactive Test Payloads
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {samplePayloads.map((sample, idx) => (
                <button
                  key={idx}
                  onClick={() => triggerEvaluation(sample.content, sample.label)}
                  className="p-3.5 rounded-xl border bg-white dark:bg-[#111A2E] hover:bg-slate-50 dark:hover:bg-[#172238] text-left flex flex-col justify-between border-slate-200 dark:border-[#27354D] transition-all group shadow-xs min-h-[90px] cursor-pointer"
                >
                  <h4 className="font-bold text-xs text-slate-900 dark:text-[#F5F7FC] group-hover:text-primary transition-colors">
                    {sample.label}
                  </h4>
                  <p className="text-[10px] text-slate-500 dark:text-[#A7B3C8] truncate w-full mt-1.5 font-mono">
                    {sample.content}
                  </p>
                </button>
              ))}
            </div>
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
                  <QrCode className="h-7 w-7" />
                </div>
                <h3 className="font-bold text-sm text-slate-800 dark:text-[#F5F7FC]">
                  Awaiting QR Barcode
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#A7B3C8] max-w-xs mx-auto leading-relaxed">
                  Upload a QR image, scan with your camera, or select a test payload to evaluate redirection destinations.
                </p>
              </motion.div>
            )}

            {!isScanning && showResults && result && (
              <motion.div
                key="results"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4"
              >
                {/* Decoded Raw Payload Box */}
                <div className="p-4 bg-slate-50 dark:bg-[#172238]/60 border border-slate-200 dark:border-[#27354D] rounded-2xl space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A7B3C8]">
                    Decoded Payload (Pre-Navigation Verification)
                  </span>
                  <p className="font-mono text-xs font-semibold text-slate-900 dark:text-[#F5F7FC] break-all select-all">
                    {decodedContent}
                  </p>
                </div>

                <SecurityResultCard result={result} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default QrScanner;
