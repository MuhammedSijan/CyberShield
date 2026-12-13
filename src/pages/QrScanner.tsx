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
      <div className="cs-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="p-3 rounded-2xl bg-[#EFF6F0] border border-[#DDECE1] w-fit shrink-0">
          <QrIllustration className="w-12 h-12" />
        </div>
        <div className="space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#477B60]">
            Optical Matrix Inspection
          </span>
          <h2 className="font-display text-3xl font-bold text-[#202A24] tracking-tight">
            QR Code Safety Checker
          </h2>
          <p className="text-sm text-[#68736C] max-w-2xl leading-relaxed">
            Extracts QR code contents locally in the browser and inspects destination URLs through the URL Analyzer and VirusTotal without navigating automatically.
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#EFF6F0] border border-[#DDECE1] flex items-center gap-2.5 text-xs sm:text-sm text-[#202A24]">
        <ShieldAlert className="h-4 w-4 text-[#477B60] shrink-0" />
        <span>Decoded URLs are displayed as plain text for inspection and are never launched automatically.</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-6">
          <div className="cs-card rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#202A24]">Upload QR Image or Scan via Camera</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="border-2 border-dashed border-[#E3E9E3] hover:border-[#477B60] rounded-2xl p-5 flex flex-col items-center justify-center text-center cursor-pointer bg-[#F8FAF8] min-h-[190px] transition-colors">
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                <UploadCloud className="h-7 w-7 text-[#477B60] mb-2" />
                <span className="text-sm font-semibold text-[#202A24]">Upload QR Image</span>
                <span className="text-xs text-[#68736C] mt-1">PNG, JPG, WebP, or screenshot</span>
                {selectedSourceName && (
                  <span className="mt-2.5 px-2.5 py-0.5 rounded-full bg-[#EFF6F0] border border-[#DDECE1] text-[#477B60] text-xs font-mono truncate max-w-[170px]">
                    {selectedSourceName}
                  </span>
                )}
              </label>

              <div className="border border-[#E3E9E3] rounded-2xl p-4 flex flex-col items-center justify-center text-center bg-[#F8FAF8] min-h-[190px]">
                {isCameraActive ? (
                  <div className="relative w-full h-[155px] rounded-xl overflow-hidden bg-[#202A24]">
                    <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                    <canvas ref={canvasRef} className="hidden" />
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-[#D65C5C] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <VideoOff className="h-3.5 w-3.5" /> Stop
                    </button>
                  </div>
                ) : (
                  <>
                    <Camera className="h-7 w-7 text-[#31845B] mb-2" />
                    <span className="text-sm font-semibold text-[#202A24]">Camera Scanner</span>
                    <span className="text-xs text-[#68736C] mt-1">Scan a QR code with your webcam</span>
                    {cameraError && <p className="text-xs text-[#D65C5C] mt-1.5">{cameraError}</p>}
                    <button
                      type="button"
                      onClick={startCamera}
                      className="mt-3 h-9 px-4 bg-[#477B60] hover:bg-[#3A664F] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                    >
                      Start Camera
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[#68736C]">
              <span>Local optical decode via jsQR</span>
              {(selectedSourceName || decodedContent) && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="hover:text-[#202A24] font-medium flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Reset
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
              Sample Decoded Payloads
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {samplePayloads.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => void evaluatePayload(sample.content, sample.label)}
                  className="p-3.5 rounded-xl border border-[#E3E9E3] bg-white hover:border-[#477B60]/50 hover:bg-[#EFF6F0]/60 text-left transition-colors cursor-pointer"
                >
                  <p className="text-xs sm:text-sm font-semibold text-[#202A24]">{sample.label}</p>
                  <p className="text-xs font-mono text-[#68736C] truncate mt-0.5">
                    {sample.content}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          {(isAnalyzing || aiLoading) && !result && (
            <div className="cs-card rounded-2xl p-8 flex items-center justify-center gap-2 text-sm text-[#68736C]">
              <Loader2 className="h-4 w-4 animate-spin text-[#477B60]" />
              <span>Decoding &amp; analyzing QR payload...</span>
            </div>
          )}

          {decodedContent && (
            <div className="cs-card rounded-2xl p-4 space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
                Original Decoded Content (Not Auto-Opened)
              </span>
              <p className="font-mono text-xs text-[#202A24] break-all select-all p-3 rounded-xl bg-[#F8FAF8] border border-[#E3E9E3]">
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
            <div className="cs-card border-dashed rounded-2xl p-10 text-center space-y-3">
              <QrIllustration className="w-14 h-14 mx-auto" />
              <h3 className="font-display text-base font-bold text-[#202A24]">Awaiting QR Code</h3>
              <p className="text-sm text-[#68736C] max-w-sm mx-auto leading-relaxed">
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
