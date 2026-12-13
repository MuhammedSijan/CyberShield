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
  source?: 'gemini' | 'fallback';
  recommendations?: string[];
  immediateActions?: string[];
}

const SECRET_LIKE_INPUT =
  /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{35}|sk-(?:proj-)?[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,})/;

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
  const [messages, setMessages] = useState<FloatingEntry[]>([
    {
      role: 'model',
      text: 'Hello! I am ShieldAI. Ask me about cybersecurity concepts or why a scan was flagged—I use the findings from your active report without overriding CyberShield’s deterministic risk engine.',
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isAiDrawerOpen && !isMinimized) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSending, isAiDrawerOpen, isMinimized]);

  useEffect(() => {
    if (isAiDrawerOpen && !isMinimized) {
      const timer = setTimeout(() => inputRef.current?.focus(), 160);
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
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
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
          source: response.source,
          recommendations: response.recommendations,
          immediateActions: response.immediateActions,
        },
      ]);
    } catch {
      setErrorBanner('Could not contact ShieldAI right now. Please try again.');
    } finally {
      setIsSending(false);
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
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className={`w-[calc(100vw-2rem)] sm:w-[400px] bg-cs-surface border border-cs-border rounded-3xl shadow-cs-md overflow-hidden flex flex-col ${
              isMinimized ? 'h-auto' : 'h-[min(540px,calc(100vh-7rem))]'
            }`}
          >
            {/* Header */}
            <div className="px-4 py-3 bg-cs-lavender/65 dark:bg-cs-lavender border-b border-cs-border flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <CyberShieldLogo size="sm" />
                <div className="min-w-0">
                  <h2 className="font-display text-xs sm:text-sm font-bold text-cs-ink truncate">
                    ShieldAI Assistant
                  </h2>
                  <p className="text-[10px] font-semibold text-cs-teal truncate">
                    AI-Assisted Explanations
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setMessages([
                      {
                        role: 'model',
                        text: 'Chat cleared. Ask a question or select a scan report to inspect.',
                      },
                    ])
                  }
                  aria-label="Clear ShieldAI conversation"
                  title="Clear chat"
                  className="p-1.5 rounded-lg text-cs-inkMuted hover:text-cs-ink hover:bg-cs-surface/70 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsMinimized((prev) => !prev)}
                  aria-label={isMinimized ? 'Expand ShieldAI panel' : 'Minimize ShieldAI panel'}
                  title={isMinimized ? 'Expand' : 'Minimize'}
                  className="p-1.5 rounded-lg text-cs-inkMuted hover:text-cs-ink hover:bg-cs-surface/70 cursor-pointer"
                >
                  {isMinimized ? <Maximize2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAiDrawerOpen(false)}
                  aria-label="Close ShieldAI panel"
                  title="Close"
                  className="p-1.5 rounded-lg text-cs-inkMuted hover:text-cs-ink hover:bg-cs-surface/70 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!isMinimized && (
              <>
                {/* Active Report Context Strip */}
                <div className="px-3.5 py-2.5 bg-cs-bg border-b border-cs-border text-[11px] flex items-center justify-between gap-2">
                  {selectedScanForAi ? (
                    <>
                      <div className="flex items-center gap-2 min-w-0">
                        <FileBarChart2 className="h-3.5 w-3.5 text-cs-cobalt shrink-0" />
                        <div className="min-w-0">
                          <span className="font-bold text-cs-ink block truncate">
                            Context: {selectedScanForAi.toolName} ({selectedScanForAi.riskLevel})
                          </span>
                          <span className="font-mono text-[10px] text-cs-inkMuted block truncate">
                            {selectedScanForAi.inputSummary}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedScanForAi(null)}
                        aria-label="Detach scan context"
                        className="text-cs-inkMuted hover:text-cs-ink shrink-0 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <div className="flex items-center justify-between w-full gap-2">
                      <span className="text-cs-inkMuted truncate">
                        {scans.length > 0
                          ? 'No scan attached. Run a check or open Reports to attach.'
                          : 'General cybersecurity Q&A mode.'}
                      </span>
                      <Link
                        to="/shield-ai"
                        onClick={() => setIsAiDrawerOpen(false)}
                        className="font-bold text-cs-cobalt hover:underline shrink-0"
                      >
                        Full View
                      </Link>
                    </div>
                  )}
                </div>

                {/* Conversation History */}
                <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-cs-bg/60">
                  {messages.map((msg, idx) => {
                    const isModel = msg.role === 'model';
                    return (
                      <div key={idx} className={`flex ${isModel ? 'justify-start' : 'justify-end'}`}>
                        <div className={`flex items-start gap-2 max-w-[90%] ${isModel ? '' : 'flex-row-reverse'}`}>
                          <div
                            className={`p-1.5 rounded-xl shrink-0 mt-0.5 border border-cs-border ${
                              isModel ? 'bg-cs-lavender text-cs-cobalt' : 'bg-cs-surface text-cs-ink'
                            }`}
                          >
                            {isModel ? (
                              <CyberShieldLogo size="sm" className="!h-4 !w-4" />
                            ) : (
                              <UserIcon className="h-3.5 w-3.5" />
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <div
                              className={`p-3 rounded-2xl text-xs leading-relaxed ${
                                isModel
                                  ? 'bg-cs-surface border border-cs-border text-cs-ink rounded-tl-sm'
                                  : 'bg-cs-cobalt text-white rounded-tr-sm'
                              }`}
                            >
                              <p className="whitespace-pre-line">{msg.text}</p>
                              {isModel && msg.source && (
                                <span className="block mt-1.5 text-[10px] font-mono opacity-65">
                                  {msg.source === 'gemini' ? 'Gemini Explanation' : 'Deterministic Fallback'}
                                </span>
                              )}
                            </div>

                            {isModel && msg.recommendations && msg.recommendations.length > 0 && (
                              <div className="p-2.5 rounded-xl bg-cs-teal/10 border border-cs-teal/30 space-y-1 text-[11px] text-cs-ink">
                                <span className="font-bold flex items-center gap-1 text-cs-teal">
                                  <CheckCircle2 className="h-3 w-3" /> Recommendations
                                </span>
                                {msg.recommendations.slice(0, 3).map((rec, i) => (
                                  <p key={i}>• {rec}</p>
                                ))}
                              </div>
                            )}

                            {isModel && msg.immediateActions && msg.immediateActions.length > 0 && (
                              <div className="p-2.5 rounded-xl bg-cs-coral/15 border border-cs-coral/40 space-y-1 text-[11px] text-cs-ink">
                                <span className="font-bold flex items-center gap-1 text-cs-coral">
                                  <AlertTriangle className="h-3 w-3" /> Immediate Actions
                                </span>
                                {msg.immediateActions.slice(0, 2).map((act, i) => (
                                  <p key={i}>• {act}</p>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {isSending && (
                    <div className="flex items-center gap-2 text-xs text-cs-inkMuted px-1">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-cs-cobalt" />
                      <span>Analyzing context...</span>
                    </div>
                  )}
                  <div ref={endRef} />
                </div>

                {/* Quick Contextual Prompt */}
                {messages.length <= 2 && !isSending && (
                  <div className="px-3.5 py-2 border-t border-cs-border bg-cs-surface">
                    <button
                      type="button"
                      onClick={() => void sendMessage(contextualPrompt)}
                      className="w-full px-3 py-1.5 rounded-xl bg-cs-lavender/70 hover:bg-cs-lavender text-left text-[11px] font-semibold text-cs-ink transition-colors cursor-pointer truncate"
                    >
                      Ask: &ldquo;{contextualPrompt}&rdquo;
                    </button>
                  </div>
                )}

                {errorBanner && (
                  <div className="mx-3 mb-2 p-2.5 rounded-xl bg-cs-coral/15 border border-cs-coral/40 text-[11px] text-cs-ink flex items-start gap-2">
                    <ShieldAlert className="h-3.5 w-3.5 text-cs-coral shrink-0 mt-0.5" />
                    <span>{errorBanner}</span>
                  </div>
                )}

                {/* Input Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void sendMessage(input);
                  }}
                  className="p-3 border-t border-cs-border bg-cs-surface flex items-center gap-2"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask ShieldAI..."
                    disabled={isSending}
                    className="flex-1 px-3.5 py-2 rounded-xl border border-cs-border bg-cs-bg text-cs-ink text-xs placeholder:text-cs-inkMuted"
                  />
                  <button
                    type="submit"
                    disabled={isSending || !input.trim()}
                    aria-label="Send message"
                    className="p-2.5 rounded-xl bg-cs-cobalt hover:bg-cs-cobaltHover disabled:opacity-50 text-white transition-colors cursor-pointer shrink-0"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Launcher Button */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => {
          setIsMinimized(false);
          setIsAiDrawerOpen(!isAiDrawerOpen);
        }}
        aria-label={isAiDrawerOpen ? 'Close ShieldAI assistant' : 'Open ShieldAI assistant'}
        className="group relative flex items-center gap-2.5 px-4 py-3 rounded-full bg-cs-ink dark:bg-cs-cobalt text-white shadow-cs-md border border-white/15 cursor-pointer"
      >
        <CyberShieldLogo size="sm" className="!h-6 !w-6" />
        <span className="font-display text-xs font-bold tracking-tight">ShieldAI</span>
        <span className="h-2 w-2 rounded-full bg-cs-teal" aria-hidden="true" />
      </motion.button>
    </div>
  );
};
