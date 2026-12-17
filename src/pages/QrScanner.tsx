import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  UploadCloud,
  Camera,
  RefreshCw,
  VideoOff,
  Loader2,
  ShieldAlert,
  QrCode,
  ArrowRight,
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
import {
  ExternalProcessingConsent,
  type ConsentStatus,
} from '../components/common/ExternalProcessingConsent';
import { inspectAndSanitizeUrlForExternal } from '../services/ai/privacySanitizer';
import { ToolHeader } from '../components/common/ToolHeader';
import { QrReticleHudVisual } from '../components/hud/ToolHudVisuals';

export const QrScanner: React.FC = () => {
  const [selectedSourceName, setSelectedSourceName] = useState<string | null>(null);
  const [decodedContent, setDecodedContent] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [consentStatus, setConsentStatus] = useState<ConsentStatus>('idle');
  const [consentError, setConsentError] = useState<string | null>(null);
  const [publicSubmitDone, setPublicSubmitDone] = useState(false);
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
      setConsentStatus('idle');
      setConsentError(null);
      setPublicSubmitDone(false);
      setAiExplanation(null);
      setSavedRecord(null);

      const localAudit = analyzeQrSafety(content);
      setResult(localAudit);
      setIsAnalyzing(false);

      const saved = await saveAuditResult(
        localAudit,
        `${localAudit.riskLevel} (${localAudit.riskScore}/100)`
      );
      setSavedRecord(saved);
      setSelectedScanForAi(saved);

      showToast(
        'QR Decoded Safely',
        'Payload inspected locally without launching destinations or transmitting externally.',
        'success'
      );
    },
    [saveAuditResult, setSelectedScanForAi, showToast]
  );

  const handleAuthorizeUrlLookup = async (submitIfNotFound = false) => {
    if (!result || !decodedContent) return;
    setConsentStatus('loading');
    setConsentError(null);
    try {
      const { audit: enrichedAudit, aiExplanation: explanation } = await aiService.enrichQrAudit(
        decodedContent,
        result,
        { submitIfNotFound }
      );
      setResult(enrichedAudit);
      setAiExplanation(explanation);
      setConsentStatus('completed');
      if (submitIfNotFound) {
        setPublicSubmitDone(true);
      }

      const saved = await saveAuditResult(enrichedAudit, explanation.summary);
      setSavedRecord(saved);
      setSelectedScanForAi(saved);
    } catch (err: unknown) {
      setConsentStatus('error');
      setConsentError(err instanceof Error ? err.message : 'External QR URL lookup failed.');
    }
  };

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
    setConsentStatus('idle');
    setConsentError(null);
    setPublicSubmitDone(false);
    setAiExplanation(null);
    setSavedRecord(null);
  };

  const samplePayloads = [
    { label: 'Official Google URL', content: 'https://google.com' },
    { label: 'Lookalike Phishing Redirect', content: 'http://paypa1-security.com/verify' },
    { label: 'Wi-Fi Configuration', content: 'WIFI:S:Office_Guest;T:WPA;P:GuestKey2026;;' },
    { label: 'UPI Collect / Refund Lure', content: 'upi://pay?pa=helpdesk@okaxis&pn=RefundDesk&am=4999&cu=INR&tn=Enter%20PIN%20to%20receive%20cashback' },
    { label: 'Crypto Payment URI', content: 'ethereum:0x71C7656EC7ab88b098defB751B7401B5f6d8976F' },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6 text-left">
      <ToolHeader
        code="MOD_04 // OPTICAL DECODE BAY"
        title="QR Code Safety Checker"
        subtitle="Decodes QR payloads locally via jsQR and passes embedded destinations through URL and VirusTotal inspection without auto-opening."
        icon={<QrCode className="h-5 w-5" />}
        rightSlot={
          <span className="font-mono text-[11px] px-3 py-1.5 rounded border border-[#343840] bg-[#17191D] text-[#78B69A] inline-flex items-center gap-2">
            <ShieldAlert className="h-3.5 w-3.5" />
            AIR-GAPPED DECODE
          </span>
        }
      />

      {/* Dual Optical Reticle Scanner Bay */}
      <div className="cs-hud-frame rounded p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#A3A6AD]">
            OPTICAL_ACQUISITION // IMAGE OR LIVE CAMERA
          </span>
          {(selectedSourceName || decodedContent) && (
            <button
              type="button"
              onClick={handleReset}
              className="font-mono text-xs text-[#747982] hover:text-[#F2F2F3] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> RESET
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* File Drop Reticle */}
          <label className="relative border border-dashed border-[#343840] hover:border-[#A8A0C8] focus-within:border-[#A8A0C8] focus-within:ring-2 focus-within:ring-[#A8A0C8]/50 rounded p-6 flex flex-col items-center justify-center text-center cursor-pointer bg-[#101114] min-h-[210px] transition-colors">
            <input type="file" accept="image/*" onChange={handleFileUpload} className="sr-only" />
            <UploadCloud className="h-7 w-7 text-[#A8A0C8] mb-2.5" />
            <span className="font-display text-sm font-semibold text-[#F2F2F3]">
              Upload QR Image
            </span>
            <span className="text-xs text-[#747982] mt-1">PNG, JPG, WebP, or screenshot</span>
            {selectedSourceName && (
              <span className="mt-3 px-3 py-1 rounded bg-[#24272D] border border-[#343840] text-[#A8A0C8] font-mono text-xs truncate max-w-[220px]">
                {selectedSourceName}
              </span>
            )}
          </label>

          {/* Live Camera Targeting Bay */}
          <div className="relative border border-[#343840] rounded p-5 flex flex-col items-center justify-center text-center bg-[#101114] min-h-[210px]">
            {isCameraActive ? (
              <div className="relative w-full h-[180px] rounded overflow-hidden bg-black border border-[#A8A0C8]/50">
                <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                <canvas ref={canvasRef} className="hidden" />
                <button
                  type="button"
                  onClick={stopCamera}
                  className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded bg-[#D97878] text-[#101114] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <VideoOff className="h-3.5 w-3.5" /> Stop Optical Feed
                </button>
              </div>
            ) : (
              <>
                <Camera className="h-7 w-7 text-[#8B9DB4] mb-2.5" />
                <span className="font-display text-sm font-semibold text-[#F2F2F3]">
                  Camera Optical Feed
                </span>
                <span className="text-xs text-[#747982] mt-1">
                  Point webcam at a physical or screen QR code
                </span>
                {cameraError && <p className="text-xs text-[#D97878] mt-2">{cameraError}</p>}
                <button
                  type="button"
                  onClick={startCamera}
                  className="mt-3.5 h-9 px-4 bg-[#24272D] hover:bg-[#2F333B] border border-[#343840] hover:border-[#A8A0C8]/60 text-[#F2F2F3] text-xs font-semibold rounded transition-colors cursor-pointer"
                >
                  Initialize Camera
                </button>
              </>
            )}
          </div>
        </div>

        {/* Sample Payloads */}
        <div className="pt-2 border-t border-[#343840] flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#747982] mr-1">
            TEST PAYLOADS:
          </span>
          {samplePayloads.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => void evaluatePayload(sample.content, sample.label)}
              className="px-2.5 py-1 rounded border border-[#343840] bg-[#1D2025] hover:bg-[#24272D] hover:border-[#A8A0C8]/50 text-xs text-[#A3A6AD] hover:text-[#F2F2F3] transition-colors cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {/* Decoded Payload Readout + Assessment */}
      {isAnalyzing && !result && (
        <div className="cs-panel rounded p-8 flex items-center justify-center gap-2.5 text-sm text-[#A3A6AD]">
          <Loader2 className="h-4 w-4 animate-spin text-[#A8A0C8]" />
          <span>Decoding &amp; analyzing QR destination...</span>
        </div>
      )}

      {decodedContent && (
        <div className="cs-panel rounded p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#A8A0C8] block">
              DECODED_DESTINATION // QUARANTINED READOUT (NOT LAUNCHED)
            </span>
            {result?.rawDetails?.payloadType === 'url' && (
              <Link
                to={`/url-analyzer?url=${encodeURIComponent(String(result.rawDetails?.normalizedUrl || decodedContent))}`}
                className="font-mono text-[11px] uppercase px-2.5 py-1 rounded bg-[#1D2025] border border-[#343840] hover:border-[#A8A0C8] text-[#F2F2F3] inline-flex items-center gap-1.5"
              >
                <span>Analyze in URL Analyzer</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>
          <p className="font-mono text-xs sm:text-sm text-[#F2F2F3] break-all select-all p-3.5 rounded bg-[#101114] border border-[#343840]">
            {decodedContent}
          </p>
        </div>
      )}

      {result ? (
        <div className="space-y-4">
          {result.rawDetails?.payloadType === 'url' && decodedContent && (
            <>
              <ExternalProcessingConsent
                title="Check QR Destination URL Reputation"
                description="Non-URL payloads (Wi-Fi passwords, UPI URIs, contacts) never leave your browser. Authorize only if you want VirusTotal and Gemini to check the sanitized URL."
                recipientLabel="VirusTotal, DoH/RDAP & ShieldAI"
                transmittedItems={[
                  'Sanitized destination URL with credentials, fragments, and tokens stripped',
                  'Cache-only VirusTotal GET lookup (no automatic public submission on 404)',
                ]}
                sanitizedPreview={
                  inspectAndSanitizeUrlForExternal(
                    String(result.rawDetails?.normalizedUrl || decodedContent)
                  ).sanitizedUrl
                }
                status={consentStatus}
                primaryActionLabel="Check Destination Reputation"
                errorMessage={consentError}
                onAuthorize={() => void handleAuthorizeUrlLookup(false)}
                onDecline={() => setConsentStatus('declined')}
              />
              {consentStatus === 'completed' &&
                !publicSubmitDone &&
                result.externalVerificationStatus?.includes('Not automatically submitted to protect URL privacy') && (
                  <div className="p-4 rounded bg-[#D9B16F]/10 border border-[#D9B16F]/35 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#F2F2F3]">
                      No cached VirusTotal report existed for this QR destination.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleAuthorizeUrlLookup(true)}
                      className="h-8 px-3.5 rounded bg-[#D9B16F] text-[#101114] text-xs font-semibold cursor-pointer"
                    >
                      Submit Sanitized URL Publicly
                    </button>
                  </div>
                )}
            </>
          )}
          <QrReticleHudVisual
            active={isCameraActive || isAnalyzing}
            payloadType={String(result.rawDetails?.payloadType || 'IDLE')}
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
          <QrCode className="h-8 w-8 text-[#747982] mx-auto" />
          <h3 className="font-display text-base font-semibold text-[#F2F2F3]">
            Ready for Optical Decode
          </h3>
          <p className="text-sm text-[#A3A6AD] max-w-md mx-auto">
            Upload a screenshot or start camera capture to extract raw QR destinations safely before trusting them.
          </p>
        </div>
      )}
    </div>
  );
};

export default QrScanner;
