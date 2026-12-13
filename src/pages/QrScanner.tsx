import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  UploadCloud,
  Camera,
  RefreshCw,
  VideoOff,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useSecurity } from '../context/SecurityContext';
import {
  decodeQrFromFile,
  decodeQrFromImageData,
  analyzeQrSafety,
} from '../services/securityEngine/qrScanner';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import type { AiExplanationResult } from '../services/ai/aiTypes';
import type { ScanRecord } from '../firebase/scanService';
import { aiService } from '../services/ai/aiService';
import { SecurityResultCard } from '../components/common/SecurityResultCard';
import { QrIllustration } from '../components/illustrations/CyberIllustrations';

export const QrScanner: React.FC = () => {
  const [selectedSourceName, setSelectedSourceName] = useState<string | null>(null);
  const [decodedContent, setDecodedContent] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [result, setResult] = useState<SecurityAuditResult | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiExplanationResult | null>(null);
  const [savedRecord, setSavedRecord] = useState<ScanRecord | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const isCameraActiveRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const { showToast } = useToast();
  const { saveAuditResult, setSelectedScanForAi } = useSecurity();

  const stopCamera = useCallback(() => {
    isCameraActiveRef.current = false;
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const evaluatePayload = useCallback(
    async (content: string, sourceLabel: string) => {
      setSelectedSourceName(sourceLabel);
      setDecodedContent(content);
      setIsAnalyzing(true);
      setAiLoading(true);
      setAiExplanation(null);
      setSavedRecord(null);

      const localAudit = analyzeQrSafety(content);
      setResult(localAudit);
      setIsAnalyzing(false);

      const { audit: enrichedAudit, aiExplanation: explanation } = await aiService.enrichQrAudit(
        content,
        localAudit
      );
      setResult(enrichedAudit);
      setAiExplanation(explanation);
      setAiLoading(false);

      const saved = await saveAuditResult(enrichedAudit, explanation.summary);
      setSavedRecord(saved);
      setSelectedScanForAi(saved);

      showToast('QR Decoded Safely', 'Decoded content inspected without opening links.', 'success');
    },
    [saveAuditResult, setSelectedScanForAi, showToast]
  );

  const scanCameraFrame = useCallback(() => {
    if (!isCameraActiveRef.current || !videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (video.readyState >= video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = decodeQrFromImageData(imageData);
        if (decoded) {
          stopCamera();
          void evaluatePayload(decoded, 'Live Camera Capture');
          return;
        }
      }
    }

    animationFrameRef.current = requestAnimationFrame(scanCameraFrame);
  }, [evaluatePayload, stopCamera]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera API is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
      });
      streamRef.current = stream;
      isCameraActiveRef.current = true;
      setIsCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      animationFrameRef.current = requestAnimationFrame(scanCameraFrame);
    } catch {
      isCameraActiveRef.current = false;
      setIsCameraActive(false);
      setCameraError('Camera permission denied or no camera device detected.');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();

    const decoded = await decodeQrFromFile(file);
    if (!decoded) {
      showToast('No QR Detected', 'Could not decode a QR code from that image.', 'warning');
      return;
    }
    void evaluatePayload(decoded, file.name);
  };

  const handleReset = () => {
    stopCamera();
    setSelectedSourceName(null);
    setDecodedContent(null);
    setResult(null);
    setAiExplanation(null);
    setSavedRecord(null);
  };

  const samplePayloads = [
    { label: 'Official Google URL', content: 'https://google.com' },
    { label: 'Lookalike Phishing Redirect', content: 'http://paypa1-security.com/verify' },
    { label: 'Wi-Fi Configuration', content: 'WIFI:S:Office_Guest;T:WPA;P:GuestKey2026;;' },
    { label: 'Crypto Payment URI', content: 'ethereum:0x71C7656EC7ab88b098defB751B7401B5f6d8976F' },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6 text-left">
      <div className="cs-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="p-3 rounded-2xl bg-cs-lavender border border-cs-border w-fit shrink-0">
          <QrIllustration className="w-14 h-14" />
        </div>
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-cs-cobalt">
            Optical Matrix Inspection
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-cs-ink tracking-tight">
            QR Code Safety Checker
          </h2>
          <p className="text-xs sm:text-sm text-cs-inkMuted max-w-2xl">
            Extracts QR code contents locally in the browser and inspects destination URLs through the URL Analyzer and VirusTotal without navigating automatically.
          </p>
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-cs-surfaceAlt/80 border border-cs-border flex items-center gap-2.5 text-xs text-cs-inkMuted">
        <ShieldAlert className="h-4 w-4 text-cs-teal shrink-0" />
        <span>Decoded URLs are displayed as plain text for inspection and are never launched automatically.</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-6">
          <div className="cs-card rounded-3xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-cs-ink">Upload QR Image or Scan via Camera</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="border-2 border-dashed border-cs-border hover:border-cs-cobalt rounded-2xl p-5 flex flex-col items-center justify-center text-center cursor-pointer bg-cs-bg min-h-[190px] transition-colors">
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                <UploadCloud className="h-7 w-7 text-cs-cobalt mb-2" />
                <span className="text-xs font-bold text-cs-ink">Upload QR Image</span>
                <span className="text-[11px] text-cs-inkMuted mt-1">PNG, JPG, WebP, or screenshot</span>
                {selectedSourceName && (
                  <span className="mt-2.5 px-2.5 py-0.5 rounded-full bg-cs-lavender text-cs-cobalt text-[10px] font-mono truncate max-w-[160px]">
                    {selectedSourceName}
                  </span>
                )}
              </label>

              <div className="border border-cs-border rounded-2xl p-4 flex flex-col items-center justify-center text-center bg-cs-bg min-h-[190px]">
                {isCameraActive ? (
                  <div className="relative w-full h-[155px] rounded-xl overflow-hidden bg-black">
                    <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                    <canvas ref={canvasRef} className="hidden" />
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-cs-coral text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <VideoOff className="h-3 w-3" /> Stop
                    </button>
                  </div>
                ) : (
                  <>
                    <Camera className="h-7 w-7 text-cs-teal mb-2" />
                    <span className="text-xs font-bold text-cs-ink">Camera Scanner</span>
                    <span className="text-[11px] text-cs-inkMuted mt-1">Scan a QR code with your webcam</span>
                    {cameraError && <p className="text-[10px] text-cs-coral mt-1">{cameraError}</p>}
                    <button
                      type="button"
                      onClick={startCamera}
                      className="mt-3 px-3.5 py-1.5 bg-cs-cobalt hover:bg-cs-cobaltHover text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      Start Camera
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-cs-inkMuted">
              <span>Local optical decode via jsQR</span>
              {(selectedSourceName || decodedContent) && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="hover:text-cs-ink flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" /> Reset
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cs-inkMuted">
              Sample Decoded Payloads
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {samplePayloads.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => void evaluatePayload(sample.content, sample.label)}
                  className="p-3.5 rounded-2xl border border-cs-border bg-cs-surface hover:border-cs-cobalt/40 hover:bg-cs-lavender/35 text-left transition-colors cursor-pointer"
                >
                  <p className="text-xs font-bold text-cs-ink">{sample.label}</p>
                  <p className="text-[11px] font-mono text-cs-inkMuted truncate mt-0.5">
                    {sample.content}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          {(isAnalyzing || aiLoading) && !result && (
            <div className="cs-card rounded-3xl p-8 flex items-center justify-center gap-2 text-xs text-cs-inkMuted">
              <Loader2 className="h-4 w-4 animate-spin text-cs-cobalt" />
              <span>Decoding &amp; analyzing QR payload...</span>
            </div>
          )}

          {decodedContent && (
            <div className="cs-card rounded-2xl p-4 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-cs-inkMuted">
                Original Decoded Content (Not Auto-Opened)
              </span>
              <p className="font-mono text-xs text-cs-ink break-all select-all p-2.5 rounded-xl bg-cs-bg border border-cs-border">
                {decodedContent}
              </p>
            </div>
          )}

          {result ? (
            <SecurityResultCard
              result={result}
              aiExplanation={aiExplanation}
              aiLoading={aiLoading}
              savedRecord={savedRecord}
            />
          ) : (
            <div className="cs-card border-dashed rounded-3xl p-10 text-center space-y-3">
              <QrIllustration className="w-14 h-14 mx-auto" />
              <h3 className="font-display text-sm font-bold text-cs-ink">Awaiting QR Code</h3>
              <p className="text-xs text-cs-inkMuted max-w-sm mx-auto leading-relaxed">
                Upload a QR image or use your camera to inspect decoded text or URL destinations safely.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QrScanner;
