import React, { useEffect, useRef, useState } from 'react';
import { Shield, Lock, Loader2, CheckCircle2, XCircle, Globe, Eye } from 'lucide-react';

export type ConsentStatus = 'idle' | 'loading' | 'completed' | 'declined' | 'error';

interface ExternalProcessingConsentProps {
  title: string;
  description: string;
  recipientLabel: string;
  transmittedItems: string[];
  sanitizedPreview?: string;
  caveatNote?: string;
  status: ConsentStatus;
  primaryActionLabel: string;
  secondaryActionLabel?: string;
  errorMessage?: string | null;
  requireModalConfirmation?: boolean;
  onAuthorize: () => void;
  onSecondaryAuthorize?: () => void;
  onDecline: () => void;
}

export const ExternalProcessingConsent: React.FC<ExternalProcessingConsentProps> = ({
  title,
  description,
  recipientLabel,
  transmittedItems,
  sanitizedPreview,
  caveatNote,
  status,
  primaryActionLabel,
  secondaryActionLabel,
  errorMessage,
  requireModalConfirmation = false,
  onAuthorize,
  onSecondaryAuthorize,
  onDecline,
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingMode, setPendingMode] = useState<'primary' | 'secondary'>('primary');
  const [showPreview, setShowPreview] = useState(false);

  const primaryBtnRef = useRef<HTMLButtonElement>(null);
  const secondaryBtnRef = useRef<HTMLButtonElement>(null);
  const modalConfirmBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirmOpen) {
      const t = setTimeout(() => modalConfirmBtnRef.current?.focus(), 40);
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setConfirmOpen(false);
          if (pendingMode === 'secondary') secondaryBtnRef.current?.focus();
          else primaryBtnRef.current?.focus();
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => {
        clearTimeout(t);
        window.removeEventListener('keydown', onKeyDown);
      };
    }
  }, [confirmOpen, pendingMode]);

  const triggerAction = (mode: 'primary' | 'secondary') => {
    if (requireModalConfirmation) {
      setPendingMode(mode);
      setConfirmOpen(true);
      return;
    }
    if (mode === 'secondary' && onSecondaryAuthorize) onSecondaryAuthorize();
    else onAuthorize();
  };

  if (status === 'completed') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="p-3.5 rounded bg-[#78B69A]/10 border border-[#78B69A]/35 flex items-center gap-2.5 text-xs text-[#F2F2F3]"
      >
        <CheckCircle2 className="h-4 w-4 text-[#78B69A] shrink-0" />
        <span>Authorized external enrichment completed ({recipientLabel}).</span>
      </div>
    );
  }

  return (
    <div className="cs-panel rounded p-4 sm:p-5 space-y-3.5 text-left" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343840] pb-2.5">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-[#A8A0C8]" />
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A8A0C8]">
            OPTIONAL EXTERNAL ENRICHMENT // CONSENT REQUIRED
          </span>
        </div>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#78B69A]">
          <Lock className="h-3 w-3" /> LOCAL RESULT COMPLETE
        </span>
      </div>

      <div className="space-y-1.5">
        <h4 className="font-display text-sm sm:text-base font-semibold text-[#F2F2F3]">{title}</h4>
        <p className="text-xs sm:text-sm text-[#A3A6AD] leading-relaxed">{description}</p>
      </div>

      <div className="p-3 rounded bg-[#101114] border border-[#343840] space-y-1.5 text-xs">
        <p className="font-mono text-[10px] uppercase tracking-wider text-[#747982]">
          RECIPIENT: <span className="text-[#F2F2F3]">{recipientLabel}</span>
        </p>
        <ul className="list-disc list-inside text-[#A3A6AD] space-y-0.5">
          {transmittedItems.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </div>

      {sanitizedPreview && (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            aria-expanded={showPreview}
            className="font-mono text-[11px] text-[#A8A0C8] hover:text-[#F2F2F3] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{showPreview ? 'Hide' : 'Preview'} Sanitized Payload Before Sending</span>
          </button>
          {showPreview && (
            <pre className="p-3 rounded bg-[#101114] border border-[#343840] font-mono text-[11px] text-[#D6D9DF] whitespace-pre-wrap break-all max-h-40 overflow-y-auto">
              {sanitizedPreview}
            </pre>
          )}
        </div>
      )}

      {caveatNote && (
        <p className="text-[11px] text-[#D9B16F] bg-[#D9B16F]/10 border border-[#D9B16F]/30 rounded px-3 py-2">
          {caveatNote}
        </p>
      )}

      {status === 'declined' && (
        <p className="text-xs text-[#A3A6AD] flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5 text-[#78B69A]" />
          <span>External processing declined. Only local deterministic analysis was performed.</span>
        </p>
      )}

      {status === 'error' && errorMessage && (
        <p role="alert" className="text-xs text-[#D97878] flex items-center gap-1.5">
          <XCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button
          ref={primaryBtnRef}
          type="button"
          disabled={status === 'loading'}
          onClick={() => triggerAction('primary')}
          className="h-9 px-4 rounded bg-[#F2F2F3] hover:bg-white disabled:opacity-60 text-[#101114] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
        >
          {status === 'loading' ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Contacting Service...
            </>
          ) : (
            primaryActionLabel
          )}
        </button>

        {secondaryActionLabel && onSecondaryAuthorize && (
          <button
            ref={secondaryBtnRef}
            type="button"
            disabled={status === 'loading'}
            onClick={() => triggerAction('secondary')}
            className="h-9 px-3.5 rounded border border-[#A8A0C8]/50 bg-[#17191D] hover:bg-[#24272D] disabled:opacity-60 text-[#F2F2F3] text-xs font-medium cursor-pointer"
          >
            {secondaryActionLabel}
          </button>
        )}

        {status !== 'declined' && (
          <button
            type="button"
            disabled={status === 'loading'}
            onClick={onDecline}
            className="h-9 px-3.5 rounded border border-[#343840] bg-[#101114] hover:bg-[#1D2025] text-[#A3A6AD] hover:text-[#F2F2F3] text-xs font-medium cursor-pointer"
          >
            Keep Local Only
          </button>
        )}
      </div>

      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="consent-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101114]/80"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#1D2025] border border-[#343840] rounded p-5 space-y-4 shadow-space-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="consent-dialog-title" className="font-display text-base font-bold text-[#F2F2F3]">
              Confirm External Processing
            </h3>
            <p className="text-xs sm:text-sm text-[#A3A6AD] leading-relaxed">
              Authorize sending strictly sanitized data to <strong>{recipientLabel}</strong>? You can keep this inspection 100% local by cancelling.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  primaryBtnRef.current?.focus();
                }}
                className="h-9 px-4 rounded border border-[#343840] text-xs font-medium text-[#A3A6AD] hover:text-[#F2F2F3] cursor-pointer"
              >
                Cancel (Keep Local)
              </button>
              <button
                ref={modalConfirmBtnRef}
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  if (pendingMode === 'secondary' && onSecondaryAuthorize) onSecondaryAuthorize();
                  else onAuthorize();
                }}
                className="h-9 px-4 rounded bg-[#F2F2F3] hover:bg-white text-[#101114] text-xs font-semibold cursor-pointer"
              >
                Confirm &amp; Send
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
