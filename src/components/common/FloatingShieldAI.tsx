import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send,
  X,
  Minus,
  Maximize2,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  User as UserIcon,
  FileBarChart2,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { useSecurity } from '../../context/SecurityContext';
import { aiService } from '../../services/ai/aiService';
import type { ChatMessage } from '../../services/ai/aiTypes';
import { CyberShieldLogo } from './CyberShieldLogo';
import { MarkdownContent } from './MarkdownContent';

const SECRET_LIKE_INPUT =
  /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{35}|sk-(?:proj-)?[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,})/;

function formatTime(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const FloatingShieldAI: React.FC = () => {
  const location = useLocation();
  const {
    scans,
    selectedScanForAi,
    setSelectedScanForAi,
    isAiDrawerOpen,
    setIsAiDrawerOpen,
    assistantMessages: messages,
    setAssistantMessages: setMessages,
    resetAssistantMessages,
    assistantServiceHealth: serviceHealth,
    setAssistantServiceHealth: setServiceHealth,
    totalScans,
    riskDistribution,
  } = useSecurity();

  const [isMinimized, setIsMinimized] = useState(false);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);

  const sendingRef = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isAiDrawerOpen && !isMinimized) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSending, isAiDrawerOpen, isMinimized]);

  useEffect(() => {
    if (isAiDrawerOpen && !isMinimized) {
      const timer = setTimeout(() => textareaRef.current?.focus(), 140);
      return () => clearTimeout(timer);
    }
  }, [isAiDrawerOpen, isMinimized]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isAiDrawerOpen) {
        setIsAiDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAiDrawerOpen, setIsAiDrawerOpen]);

  const sendMessage = async (rawText: string, isRetry = false) => {
    const trimmed = rawText.trim();
    if (!trimmed || sendingRef.current) return;

    if (SECRET_LIKE_INPUT.test(trimmed)) {
      setErrorBanner(
        'That looks like a private key or API secret. Never paste raw secrets into AI chat—use the API Key & Secret Detector instead.'
      );
      return;
    }

    sendingRef.current = true;
    setErrorBanner(null);
    setLastFailedQuestion(null);
    if (!isRetry) {
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }

    const baseMessages = isRetry ? messages : [
      ...messages,
      { role: 'user' as const, text: trimmed, timestamp: new Date().toISOString() },
    ];
    if (!isRetry) {
      setMessages(baseMessages);
    }
    setIsSending(true);

    const historyPayload: ChatMessage[] = baseMessages
      .filter((m) => !m.retryQuestion)
      .slice(-8)
      .map((m) => ({
        role: m.role,
        text: m.text,
      }));

    try {
      const response = await aiService.askSecurityAssistant(
        trimmed,
        historyPayload,
        selectedScanForAi,
        {
          totalScans,
          highRiskCount: riskDistribution.highOrMalicious,
          suspiciousCount: riskDistribution.suspicious,
        }
      );

      if (response.available && response.source === 'gemini') {
        setServiceHealth('available');
      } else {
        setServiceHealth('unavailable');
      }

      setMessages((prev) => {
        const cleaned = isRetry ? prev.filter((m) => !m.retryQuestion) : prev;
        return [
          ...cleaned,
          {
            role: 'model',
            text: response.answer,
            timestamp: new Date().toISOString(),
            source: response.source,
            recommendations: response.recommendations,
            immediateActions: response.immediateActions,
            retryQuestion: response.available ? undefined : trimmed,
          },
        ];
      });
    } catch {
      setServiceHealth('unavailable');
      setLastFailedQuestion(trimmed);
      setErrorBanner(
        'ShieldAI is temporarily unavailable. Please try again shortly. CyberShield’s security analysis tools remain operational.'
      );
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 104)}px`;
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const contextualPrompt = selectedScanForAi
    ? selectedScanForAi.toolId === 'url-analyzer'
      ? 'Why was this URL classified this way?'
      : `Explain the ${selectedScanForAi.riskLevel} result for this ${selectedScanForAi.toolName} scan`
    : 'How do I spot phishing links before clicking?';

  if (location.pathname.startsWith('/shield-ai')) {
    return null;
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      <AnimatePresence>
        {isAiDrawerOpen && (
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="ShieldAI Security Assistant"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={`w-[calc(100vw-2rem)] sm:w-[410px] bg-[#1D2025] border border-[#343840] rounded shadow-space-elevated overflow-hidden flex flex-col ${isMinimized ? 'h-auto' : 'h-[min(560px,calc(100vh-7.5rem))]'
              }`}
          >
            {/* Solid Opaque Dark Header */}
            <div className="px-4 py-3 bg-[#17191D] border-b border-[#343840] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <CyberShieldLogo size="sm" />
                <div className="min-w-0 text-left">
                  <h2 className="font-display text-sm font-bold text-[#F2F2F3] truncate">
                    ShieldAI Assistant
                  </h2>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#A8A0C8] truncate">
                    SECURITY ASSISTANT // ADVISORY
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setErrorBanner(null);
                    setLastFailedQuestion(null);
                    resetAssistantMessages(
                      'Chat cleared. Ask a cybersecurity question or select a scan report to inspect.'
                    );
                  }}
                  aria-label="Clear ShieldAI conversation"
                  title="Clear chat"
                  className="p-1.5 rounded text-[#747982] hover:text-[#F2F2F3] hover:bg-[#24272D] cursor-pointer transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsMinimized((prev) => !prev)}
                  aria-label={isMinimized ? 'Expand ShieldAI panel' : 'Minimize ShieldAI panel'}
                  title={isMinimized ? 'Expand' : 'Minimize'}
                  className="p-1.5 rounded text-[#747982] hover:text-[#F2F2F3] hover:bg-[#24272D] cursor-pointer transition-colors"
                >
                  {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAiDrawerOpen(false)}
                  aria-label="Close ShieldAI panel"
                  title="Close"
                  className="p-1.5 rounded text-[#747982] hover:text-[#F2F2F3] hover:bg-[#24272D] cursor-pointer transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!isMinimized && (
              <>
                {/* Active Report Context Strip */}
                <div className="px-4 py-2.5 bg-[#24272D] border-b border-[#343840] text-xs flex items-center justify-between gap-2 shrink-0">
                  {selectedScanForAi ? (
                    <>
                      <div className="flex items-center gap-2 min-w-0 text-left">
                        <FileBarChart2 className="h-4 w-4 text-[#A8A0C8] shrink-0" />
                        <div className="min-w-0">
                          <span className="font-semibold text-[#F2F2F3] block truncate">
                            {selectedScanForAi.toolName} ({selectedScanForAi.riskLevel})
                          </span>
                          <span className="font-mono text-[11px] text-[#A3A6AD] block truncate">
                            {selectedScanForAi.inputSummary}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          to="/shield-ai"
                          onClick={() => {
                            setIsMinimized(false);
                            setIsAiDrawerOpen(false);
                          }}
                          className="font-mono text-[11px] uppercase text-[#A8A0C8] hover:text-[#F2F2F3] shrink-0"
                        >
                          FULL VIEW →
                        </Link>
                        <button
                          type="button"
                          onClick={() => setSelectedScanForAi(null)}
                          aria-label="Detach scan context"
                          title="Detach context"
                          className="p-1 rounded text-[#747982] hover:text-[#F2F2F3] hover:bg-[#1D2025] shrink-0 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between w-full gap-2">
                      <span className="text-[#A3A6AD] truncate">
                        {scans.length > 0
                          ? 'No scan attached. Open Reports to attach.'
                          : 'General cybersecurity Q&A mode.'}
                      </span>
                      <Link
                        to="/shield-ai"
                        onClick={() => {
                          setIsMinimized(false);
                          setIsAiDrawerOpen(false);
                        }}
                        className="font-mono text-[11px] uppercase text-[#A8A0C8] hover:text-[#F2F2F3] shrink-0"
                      >
                        FULL VIEW →
                      </Link>
                    </div>
                  )}
                </div>

                {/* Solid Opaque Dark Conversation Area */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#101114]">
                  {messages.map((msg, idx) => {
                    const isModel = msg.role === 'model';
                    return (
                      <div key={idx} className={`flex ${isModel ? 'justify-start' : 'justify-end'}`}>
                        <div
                          className={`flex items-start gap-2.5 max-w-[88%] ${isModel ? '' : 'flex-row-reverse'
                            }`}
                        >
                          <div
                            className={`p-1.5 rounded shrink-0 mt-0.5 border ${isModel
                              ? 'bg-[#1D2025] border-[#343840] text-[#A8A0C8]'
                              : 'bg-[#24272D] border-[#A8A0C8]/40 text-[#F2F2F3]'
                              }`}
                          >
                            {isModel ? (
                              <CyberShieldLogo size="sm" className="[&>div]:!h-5 [&>div]:!w-5" />
                            ) : (
                              <UserIcon className="h-4 w-4 text-[#A3A6AD]" />
                            )}
                          </div>

                          <div className="space-y-2 min-w-0">
                            <div
                              className={`px-3.5 py-2.5 rounded text-sm leading-relaxed text-left break-words ${isModel
                                ? 'bg-[#1D2025] border border-[#343840] text-[#F2F2F3]'
                                : 'bg-[#24272D] border border-[#A8A0C8]/40 text-[#F2F2F3]'
                                }`}
                            >
                              <MarkdownContent content={msg.text} />
                              <div className="flex items-center justify-between gap-3 mt-2 font-mono text-[10px] text-[#747982]">
                                <span>{formatTime(msg.timestamp)}</span>
                                <div className="flex items-center gap-2.5">
                                  {isModel && msg.retryQuestion && (
                                    <button
                                      type="button"
                                      disabled={isSending}
                                      onClick={() => void sendMessage(msg.retryQuestion!, true)}
                                      className="inline-flex items-center gap-1 text-[#A8A0C8] hover:text-[#F2F2F3] disabled:opacity-50 cursor-pointer"
                                    >
                                      <RotateCcw className="h-3 w-3" />
                                      <span>Retry</span>
                                    </button>
                                  )}
                                  {isModel && msg.source && (
                                    <span className="uppercase">
                                      {msg.source === 'gemini' ? 'ShieldAI' : 'Local Security Guidance'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {isModel && msg.recommendations && msg.recommendations.length > 0 && (
                              <div className="p-3 rounded bg-[#17191D] border border-[#78B69A]/35 space-y-1 text-xs text-[#F2F2F3] text-left">
                                <span className="font-mono text-[10px] uppercase flex items-center gap-1.5 text-[#78B69A]">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Recommendations
                                </span>
                                {msg.recommendations.slice(0, 3).map((rec, i) => (
                                  <p key={i} className="leading-relaxed text-[#A3A6AD]">
                                    • {rec}
                                  </p>
                                ))}
                              </div>
                            )}

                            {isModel && msg.immediateActions && msg.immediateActions.length > 0 && (
                              <div className="p-3 rounded bg-[#D97878]/10 border border-[#D97878]/40 space-y-1 text-xs text-[#F2F2F3] text-left">
                                <span className="font-mono text-[10px] uppercase flex items-center gap-1.5 text-[#D97878]">
                                  <AlertTriangle className="h-3.5 w-3.5" /> Immediate Actions
                                </span>
                                {msg.immediateActions.slice(0, 2).map((act, i) => (
                                  <p key={i} className="leading-relaxed">
                                    • {act}
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {isSending && (
                    <div className="flex items-center gap-2 font-mono text-xs text-[#A3A6AD] px-1">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#A8A0C8]" />
                      <span>CONSULTING SHIELDAI...</span>
                    </div>
                  )}
                  <div ref={endRef} />
                </div>

                {/* Quick Contextual Prompt */}
                {messages.length <= 2 && !isSending && (
                  <div className="px-3.5 py-2 border-t border-[#343840] bg-[#17191D] shrink-0">
                    <button
                      type="button"
                      onClick={() => void sendMessage(contextualPrompt)}
                      className="w-full px-3 py-2 rounded bg-[#24272D] hover:bg-[#2E323A] border border-[#343840] text-left text-xs font-medium text-[#F2F2F3] transition-colors cursor-pointer truncate"
                    >
                      Ask: &ldquo;{contextualPrompt}&rdquo;
                    </button>
                  </div>
                )}

                {errorBanner && (
                  <div className="mx-3 my-2 p-3 rounded bg-[#D97878]/12 border border-[#D97878]/45 text-xs text-[#F2F2F3] flex items-start gap-2 shrink-0 text-left">
                    <ShieldAlert className="h-4 w-4 text-[#D97878] shrink-0 mt-0.5" />
                    <div className="flex-1 space-y-1.5">
                      <span>{errorBanner}</span>
                      {lastFailedQuestion && (
                        <div>
                          <button
                            type="button"
                            disabled={isSending}
                            onClick={() => void sendMessage(lastFailedQuestion, true)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A8A0C8] hover:text-[#F2F2F3] cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Retry request
                          </button>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setErrorBanner(null)}
                      aria-label="Dismiss error"
                      className="text-[#A3A6AD] hover:text-[#F2F2F3] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Input Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void sendMessage(input);
                  }}
                  className="p-3 border-t border-[#343840] bg-[#17191D] flex items-end gap-2 shrink-0"
                >
                  <label htmlFor="floating-shield-ai-input" className="sr-only">
                    Message ShieldAI
                  </label>
                  <textarea
                    id="floating-shield-ai-input"
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={handleTextareaChange}
                    onKeyDown={handleTextareaKeyDown}
                    placeholder="Ask ShieldAI... (Shift+Enter for new line)"
                    disabled={isSending}
                    className="flex-1 min-h-[42px] max-h-[104px] px-3.5 py-2.5 rounded border border-[#343840] bg-[#101114] text-[#F2F2F3] text-sm placeholder:text-[#747982] resize-none leading-snug"
                  />
                  <button
                    type="submit"
                    disabled={isSending || !input.trim()}
                    aria-label="Send message"
                    className="h-[42px] w-[42px] rounded bg-[#F2F2F3] hover:bg-white disabled:opacity-45 text-[#101114] transition-colors flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Solid Space Launcher Pill */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => {
          setIsMinimized(false);
          setIsAiDrawerOpen(!isAiDrawerOpen);
        }}
        aria-expanded={isAiDrawerOpen}
        aria-label={isAiDrawerOpen ? 'Close ShieldAI assistant' : 'Open ShieldAI assistant'}
        className="flex items-center gap-2.5 px-4 py-2.5 rounded bg-[#1D2025] hover:bg-[#24272D] text-[#F2F2F3] shadow-space-elevated border border-[#A8A0C8]/55 cursor-pointer transition-colors"
      >
        <CyberShieldLogo size="sm" className="[&>div]:!h-6 [&>div]:!w-6" />
        <span className="font-display text-xs font-bold tracking-[0.12em] uppercase">ShieldAI</span>
        <span
          className={`h-2 w-2 rounded-full ${serviceHealth === 'available'
            ? 'bg-[#78B69A]'
            : serviceHealth === 'unavailable'
              ? 'bg-[#D9B16F]'
              : 'bg-[#747982]'
            }`}
          aria-hidden="true"
        />
      </motion.button>
    </div>
  );
};
