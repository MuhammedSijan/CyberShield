import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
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
} from 'lucide-react';
import { useSecurity } from '../../context/SecurityContext';
import { aiService } from '../../services/ai/aiService';
import type { ChatMessage } from '../../services/ai/aiTypes';
import { CyberShieldLogo } from './CyberShieldLogo';

interface FloatingEntry {
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  source?: 'gemini' | 'fallback';
  recommendations?: string[];
  immediateActions?: string[];
}

const SECRET_LIKE_INPUT =
  /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{35}|sk-(?:proj-)?[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,})/;

function formatTime(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderFormattedText(text: string): React.ReactNode {
  // Split inline code (`...`) safely without using HTML injection
  const segments = text.split(/(`[^`]+`)/g);
  return segments.map((seg, i) => {
    if (seg.startsWith('`') && seg.endsWith('`') && seg.length > 2) {
      return (
        <code
          key={i}
          className="font-mono text-xs px-1.5 py-0.5 rounded bg-white/80 border border-[#DDECE1] text-[#202A24] break-all"
        >
          {seg.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{seg}</React.Fragment>;
  });
}

export const FloatingShieldAI: React.FC = () => {
  const {
    scans,
    selectedScanForAi,
    setSelectedScanForAi,
    isAiDrawerOpen,
    setIsAiDrawerOpen,
    totalScans,
    riskDistribution,
  } = useSecurity();

  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<FloatingEntry[]>(() => [
    {
      role: 'model',
      text: 'Hello! I am ShieldAI. Ask me about cybersecurity concepts or why a scan was flagged—I use findings from your active report without overriding CyberShield’s deterministic risk engine.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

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

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    if (SECRET_LIKE_INPUT.test(trimmed)) {
      setErrorBanner(
        'That looks like a private key or API secret. Never paste raw secrets into AI chat—use the API Key & Secret Detector instead.'
      );
      return;
    }

    setErrorBanner(null);
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    setMessages((prev) => [
      ...prev,
      { role: 'user', text: trimmed, timestamp: new Date().toISOString() },
    ]);
    setIsSending(true);

    const historyPayload: ChatMessage[] = messages.slice(-8).map((m) => ({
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

      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: response.answer,
          timestamp: new Date().toISOString(),
          source: response.source,
          recommendations: response.recommendations,
          immediateActions: response.immediateActions,
        },
      ]);
    } catch {
      setErrorBanner(
        'Could not reach the ShieldAI Gemini backend right now. All local security analyzers remain fully functional.'
      );
    } finally {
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

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      <AnimatePresence>
        {isAiDrawerOpen && (
          <motion.section
            role="dialog"
            aria-label="ShieldAI Security Assistant"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={`w-[calc(100vw-2rem)] sm:w-[410px] bg-white border border-[#E3E9E3] rounded-2xl shadow-cs-md overflow-hidden flex flex-col ${
              isMinimized ? 'h-auto' : 'h-[min(560px,calc(100vh-7.5rem))]'
            }`}
          >
            {/* Solid Header */}
            <div className="px-4 py-3 bg-[#F8FAF8] border-b border-[#E3E9E3] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <CyberShieldLogo size="sm" className="[&>div]:!h-8 [&>div]:!w-8" />
                <div className="min-w-0 text-left">
                  <h2 className="font-display text-sm font-bold text-[#202A24] truncate">
                    ShieldAI Assistant
                  </h2>
                  <p className="text-xs font-medium text-[#31845B] truncate">
                    AI-Assisted Explanations
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setErrorBanner(null);
                    setMessages([
                      {
                        role: 'model',
                        text: 'Chat cleared. Ask a cybersecurity question or select a scan report to inspect.',
                        timestamp: new Date().toISOString(),
                      },
                    ]);
                  }}
                  aria-label="Clear ShieldAI conversation"
                  title="Clear chat"
                  className="p-1.5 rounded-lg text-[#68736C] hover:text-[#202A24] hover:bg-[#F0F5F0] cursor-pointer transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsMinimized((prev) => !prev)}
                  aria-label={isMinimized ? 'Expand ShieldAI panel' : 'Minimize ShieldAI panel'}
                  title={isMinimized ? 'Expand' : 'Minimize'}
                  className="p-1.5 rounded-lg text-[#68736C] hover:text-[#202A24] hover:bg-[#F0F5F0] cursor-pointer transition-colors"
                >
                  {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAiDrawerOpen(false)}
                  aria-label="Close ShieldAI panel"
                  title="Close"
                  className="p-1.5 rounded-lg text-[#68736C] hover:text-[#202A24] hover:bg-[#F0F5F0] cursor-pointer transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!isMinimized && (
              <>
                {/* Active Report Context Strip */}
                <div className="px-4 py-2.5 bg-[#EFF6F0] border-b border-[#DDECE1] text-xs flex items-center justify-between gap-2 shrink-0">
                  {selectedScanForAi ? (
                    <>
                      <div className="flex items-center gap-2 min-w-0 text-left">
                        <FileBarChart2 className="h-4 w-4 text-[#477B60] shrink-0" />
                        <div className="min-w-0">
                          <span className="font-semibold text-[#202A24] block truncate">
                            Context: {selectedScanForAi.toolName} ({selectedScanForAi.riskLevel})
                          </span>
                          <span className="font-mono text-xs text-[#68736C] block truncate">
                            {selectedScanForAi.inputSummary}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedScanForAi(null)}
                        aria-label="Detach scan context"
                        title="Detach context"
                        className="p-1 rounded-md text-[#68736C] hover:text-[#202A24] hover:bg-white shrink-0 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <div className="flex items-center justify-between w-full gap-2">
                      <span className="text-[#68736C] truncate">
                        {scans.length > 0
                          ? 'No scan attached. Open Reports to attach.'
                          : 'General cybersecurity Q&A mode.'}
                      </span>
                      <Link
                        to="/shield-ai"
                        onClick={() => setIsAiDrawerOpen(false)}
                        className="font-semibold text-[#477B60] hover:underline shrink-0"
                      >
                        Full View
                      </Link>
                    </div>
                  )}
                </div>

                {/* Solid Opaque Conversation Area */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F8FAF8]">
                  {messages.map((msg, idx) => {
                    const isModel = msg.role === 'model';
                    return (
                      <div key={idx} className={`flex ${isModel ? 'justify-start' : 'justify-end'}`}>
                        <div
                          className={`flex items-start gap-2.5 max-w-[88%] ${
                            isModel ? '' : 'flex-row-reverse'
                          }`}
                        >
                          <div
                            className={`p-1.5 rounded-lg shrink-0 mt-0.5 border ${
                              isModel
                                ? 'bg-[#EFF6F0] border-[#DDECE1] text-[#477B60]'
                                : 'bg-white border-[#E3E9E3] text-[#202A24]'
                            }`}
                          >
                            {isModel ? (
                              <CyberShieldLogo size="sm" className="[&>div]:!h-5 [&>div]:!w-5 [&>div]:!rounded-md" />
                            ) : (
                              <UserIcon className="h-4 w-4 text-[#68736C]" />
                            )}
                          </div>

                          <div className="space-y-2 min-w-0">
                            <div
                              className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed text-left break-words ${
                                isModel
                                  ? 'bg-[#EFF6F0] border border-[#DDECE1] text-[#202A24] rounded-tl-sm'
                                  : 'bg-white border border-[#E3E9E3] text-[#202A24] rounded-tr-sm shadow-cs-sm'
                              }`}
                            >
                              <p className="whitespace-pre-line">{renderFormattedText(msg.text)}</p>
                              <div className="flex items-center justify-between gap-3 mt-1.5 text-[11px] text-[#68736C]">
                                <span>{formatTime(msg.timestamp)}</span>
                                {isModel && msg.source && (
                                  <span className="font-medium">
                                    {msg.source === 'gemini' ? 'Gemini AI' : 'Local Fallback'}
                                  </span>
                                )}
                              </div>
                            </div>

                            {isModel && msg.recommendations && msg.recommendations.length > 0 && (
                              <div className="p-3 rounded-xl bg-white border border-[#DDECE1] space-y-1 text-xs text-[#202A24] text-left">
                                <span className="font-semibold flex items-center gap-1.5 text-[#31845B]">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Recommendations
                                </span>
                                {msg.recommendations.slice(0, 3).map((rec, i) => (
                                  <p key={i} className="leading-relaxed text-[#68736C]">
                                    • {rec}
                                  </p>
                                ))}
                              </div>
                            )}

                            {isModel && msg.immediateActions && msg.immediateActions.length > 0 && (
                              <div className="p-3 rounded-xl bg-[#FDF0F0] border border-[#D65C5C]/35 space-y-1 text-xs text-[#202A24] text-left">
                                <span className="font-semibold flex items-center gap-1.5 text-[#D65C5C]">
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
                    <div className="flex items-center gap-2 text-xs sm:text-sm text-[#68736C] px-1">
                      <Loader2 className="h-4 w-4 animate-spin text-[#477B60]" />
                      <span>Analyzing context...</span>
                    </div>
                  )}
                  <div ref={endRef} />
                </div>

                {/* Quick Contextual Prompt */}
                {messages.length <= 2 && !isSending && (
                  <div className="px-3.5 py-2 border-t border-[#E3E9E3] bg-white shrink-0">
                    <button
                      type="button"
                      onClick={() => void sendMessage(contextualPrompt)}
                      className="w-full px-3 py-2 rounded-xl bg-[#EFF6F0] hover:bg-[#DDECE1]/70 border border-[#DDECE1] text-left text-xs font-medium text-[#202A24] transition-colors cursor-pointer truncate"
                    >
                      Ask: &ldquo;{contextualPrompt}&rdquo;
                    </button>
                  </div>
                )}

                {errorBanner && (
                  <div className="mx-3 my-2 p-3 rounded-xl bg-[#FDF0F0] border border-[#D65C5C]/35 text-xs text-[#202A24] flex items-start gap-2 shrink-0 text-left">
                    <ShieldAlert className="h-4 w-4 text-[#D65C5C] shrink-0 mt-0.5" />
                    <span className="flex-1">{errorBanner}</span>
                    <button
                      type="button"
                      onClick={() => setErrorBanner(null)}
                      aria-label="Dismiss error"
                      className="text-[#68736C] hover:text-[#202A24] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Input Bar (Supports Enter to send, Shift+Enter for newline) */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void sendMessage(input);
                  }}
                  className="p-3 border-t border-[#E3E9E3] bg-white flex items-end gap-2 shrink-0"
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
                    className="flex-1 min-h-[42px] max-h-[104px] px-3.5 py-2.5 rounded-xl border border-[#E3E9E3] bg-[#F8FAF8] text-[#202A24] text-sm placeholder:text-[#68736C]/70 resize-none leading-snug"
                  />
                  <button
                    type="submit"
                    disabled={isSending || !input.trim()}
                    aria-label="Send message"
                    className="h-[42px] w-[42px] rounded-xl bg-[#477B60] hover:bg-[#3A664F] disabled:opacity-50 text-white transition-colors flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Solid Floating Launcher Button */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => {
          setIsMinimized(false);
          setIsAiDrawerOpen(!isAiDrawerOpen);
        }}
        aria-label={isAiDrawerOpen ? 'Close ShieldAI assistant' : 'Open ShieldAI assistant'}
        className="flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#477B60] hover:bg-[#3A664F] text-white shadow-cs-md border border-[#3A664F] cursor-pointer transition-colors"
      >
        <CyberShieldLogo size="sm" className="[&>div]:!h-6 [&>div]:!w-6 [&>div]:!bg-white [&>div]:!border-0 [&>div]:!rounded-full" />
        <span className="font-display text-sm font-bold tracking-tight">ShieldAI</span>
        <span className="h-2 w-2 rounded-full bg-[#DDECE1]" aria-hidden="true" />
      </motion.button>
    </div>
  );
};
