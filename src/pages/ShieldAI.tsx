import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Send,
  User as UserIcon,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Trash2,
  FileBarChart2,
  ShieldAlert,
  X,
  Bot,
  RotateCcw,
  ArrowLeft,
} from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { aiService } from '../services/ai/aiService';
import type { ChatMessage } from '../services/ai/aiTypes';
import { CyberShieldLogo } from '../components/common/CyberShieldLogo';
import { ToolHeader } from '../components/common/ToolHeader';
import { MarkdownContent } from '../components/common/MarkdownContent';

const SECRET_LIKE_INPUT =
  /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{35}|sk-(?:proj-)?[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,})/;

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const ShieldAI: React.FC = () => {
  const navigate = useNavigate();
  const {
    scans,
    selectedScanForAi,
    setSelectedScanForAi,
    assistantMessages: messages,
    setAssistantMessages: setMessages,
    resetAssistantMessages,
    setAssistantServiceHealth,
    totalScans,
    riskDistribution,
  } = useSecurity();

  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [privacyWarning, setPrivacyWarning] = useState<string | null>(null);

  const sendingRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const sendMessage = async (rawText: string, isRetry = false) => {
    const trimmed = rawText.trim();
    if (!trimmed || sendingRef.current) return;

    if (SECRET_LIKE_INPUT.test(trimmed)) {
      setPrivacyWarning(
        'Detected what looks like a private key or API secret in your message. Do not paste raw secrets or passwords into AI chat—use the local API Key & Secret Detector instead.'
      );
      return;
    }

    sendingRef.current = true;
    setPrivacyWarning(null);
    if (!isRetry) {
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }

    const baseMessages = isRetry
      ? messages
      : [...messages, { role: 'user' as const, text: trimmed, timestamp: new Date().toISOString() }];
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

      setAssistantServiceHealth(response.available && response.source === 'gemini' ? 'available' : 'unavailable');

      setMessages((prev) => {
        const cleaned = isRetry ? prev.filter((m) => !m.retryQuestion) : prev;
        return [
          ...cleaned,
          {
            role: 'model',
            text: response.answer,
            timestamp: new Date().toISOString(),
            source: response.source,
            indicators: response.indicators,
            recommendations: response.recommendations,
            immediateActions: response.immediateActions,
            retryQuestion: response.available ? undefined : trimmed,
          },
        ];
      });
    } catch {
      setAssistantServiceHealth('unavailable');
      setMessages((prev) => {
        const cleaned = isRetry ? prev.filter((m) => !m.retryQuestion) : prev;
        return [
          ...cleaned,
          {
            role: 'model',
            text: 'ShieldAI is temporarily unavailable. Please try again shortly.\n\nCyberShield’s security analysis tools remain operational.',
            timestamp: new Date().toISOString(),
            source: 'fallback',
            retryQuestion: trimmed,
          },
        ];
      });
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  };

  const quickPrompts = selectedScanForAi
    ? [
      `Explain the ${selectedScanForAi.riskLevel} result for "${selectedScanForAi.inputSummary}"`,
      'What do the technical findings and evidence mean?',
      'What precautions should I take based on this scan and its limitations?',
    ]
    : [
      'What is Punycode and why can it be risky in URLs?',
      'Why does HTTPS not guarantee a website is safe?',
      'How should I handle an unknown PDF with /OpenAction or /JS tokens?',
      'What should I do if an API key is accidentally committed to Git?',
    ];

  const eligibleScans = scans.filter(
    (s) => s.toolId !== 'secret-detector' && s.toolId !== 'password-checker'
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6 text-left">
      <ToolHeader
        code="SECURITY ASSISTANT // ADVISORY"
        title="ShieldAI Workspace"
        subtitle="AI-assisted security guidance via secured cloud functions. Explains findings and terminology without fabricating telemetry or altering risk scores."
        icon={<Bot className="h-5 w-5" />}
        rightSlot={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/hub'))}
              aria-label="Go back"
              className="h-10 px-4 rounded border border-[#343840] bg-[#17191D] hover:bg-[#24272D] text-xs sm:text-sm font-medium text-[#F2F2F3] flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 text-[#A8A0C8]" /> Back
            </button>
            <button
              type="button"
              onClick={() => {
                setPrivacyWarning(null);
                resetAssistantMessages(
                  'Conversation reset. Select a scan report or ask a cybersecurity question.'
                );
              }}
              className="h-10 px-4 rounded border border-[#343840] bg-[#17191D] hover:bg-[#24272D] text-xs sm:text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" /> Clear Chat
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Context Selector */}
        <div className="lg:col-span-4 space-y-4">
          <div className="cs-panel rounded p-5 space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#343840] pb-2.5">
              <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[#A3A6AD] flex items-center gap-1.5">
                <FileBarChart2 className="h-4 w-4 text-[#A8A0C8]" />
                <span>Scan Context</span>
              </h3>
              {selectedScanForAi && (
                <button
                  type="button"
                  onClick={() => setSelectedScanForAi(null)}
                  className="font-mono text-xs text-[#747982] hover:text-[#F2F2F3] flex items-center gap-1 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" /> DETACH
                </button>
              )}
            </div>

            {selectedScanForAi ? (
              <div className="p-3.5 rounded bg-[#24272D] border border-[#A8A0C8]/45 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F2F2F3]">{selectedScanForAi.toolName}</span>
                  <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-[#101114] border border-[#343840] text-[#A8A0C8]">
                    {selectedScanForAi.riskLevel}
                  </span>
                </div>
                <p className="text-xs font-mono text-[#A3A6AD] break-all">
                  {selectedScanForAi.inputSummary}
                </p>
                <p className="font-mono text-[11px] text-[#747982]">
                  {selectedScanForAi.findings.length} finding(s) • SCORE {selectedScanForAi.riskScore}/100
                </p>
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-[#A3A6AD] leading-relaxed">
                Attach a URL, phishing, QR, or file scan below for contextual explanation. Password and secret scans are excluded for privacy.
              </p>
            )}

            {eligibleScans.length > 0 && (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {eligibleScans.slice(0, 8).map((scan) => {
                  const active = selectedScanForAi?.id === scan.id;
                  return (
                    <button
                      key={scan.id}
                      type="button"
                      onClick={() => setSelectedScanForAi(scan)}
                      className={`w-full p-3 rounded border text-left transition-colors cursor-pointer ${active
                        ? 'border-[#A8A0C8] bg-[#24272D]'
                        : 'border-[#343840] bg-[#17191D] hover:bg-[#1D2025]'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#F2F2F3] truncate">{scan.toolName}</span>
                        <span className="font-mono text-[#747982] shrink-0">{scan.riskScore}/100</span>
                      </div>
                      <p className="text-xs font-mono text-[#A3A6AD] truncate mt-0.5">
                        {scan.inputSummary}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="cs-panel rounded p-5 space-y-2.5">
            <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[#747982]">
              SUGGESTED QUERIES
            </h3>
            <div className="space-y-2">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isSending}
                  onClick={() => void sendMessage(prompt)}
                  className="w-full p-3 rounded bg-[#17191D] hover:bg-[#24272D] border border-[#343840] hover:border-[#A8A0C8]/50 text-left text-xs sm:text-sm text-[#F2F2F3] transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Solid Opaque Chat Workspace */}
        <div className="lg:col-span-8 bg-[#1D2025] border border-[#343840] rounded shadow-space-panel flex flex-col h-[600px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#343840] flex items-center justify-between bg-[#17191D]">
            <div className="flex items-center gap-2.5 text-sm font-bold text-[#F2F2F3]">
              <CyberShieldLogo size="sm" />
              <span>ShieldAI Security Analyst</span>
            </div>
            <span className="font-mono text-[11px] uppercase text-[#747982]">
              NEVER OVERRIDES RISK ENGINE
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#101114]">
            {messages.map((msg, idx) => {
              const isModel = msg.role === 'model';
              return (
                <div key={idx} className={`flex ${isModel ? 'justify-start' : 'justify-end'}`}>
                  <div className={`flex items-start gap-2.5 max-w-[85%] ${isModel ? '' : 'flex-row-reverse'}`}>
                    <div
                      className={`p-2 rounded shrink-0 border ${isModel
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
                        className={`px-4 py-3 rounded text-sm leading-relaxed break-words ${isModel
                          ? 'bg-[#1D2025] border border-[#343840] text-[#F2F2F3]'
                          : 'bg-[#24272D] border border-[#A8A0C8]/40 text-[#F2F2F3]'
                          }`}
                      >
                        <MarkdownContent content={msg.text} />
                        <div className="flex items-center justify-between gap-3 mt-2 font-mono text-[10px] text-[#747982]">
                          <span>{formatTime(msg.timestamp)}</span>
                          <div className="flex items-center gap-3">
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
                        <div className="p-3.5 rounded bg-[#17191D] border border-[#78B69A]/35 space-y-1">
                          <span className="font-mono text-[10px] uppercase text-[#78B69A] flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Precautions &amp; Recommendations
                          </span>
                          {msg.recommendations.map((r, i) => (
                            <p key={i} className="text-xs sm:text-sm text-[#A3A6AD]">
                              • {r}
                            </p>
                          ))}
                        </div>
                      )}

                      {isModel && msg.immediateActions && msg.immediateActions.length > 0 && (
                        <div className="p-3.5 rounded bg-[#D97878]/10 border border-[#D97878]/40 space-y-1">
                          <span className="font-mono text-[10px] uppercase text-[#D97878] flex items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5" /> Immediate Actions
                          </span>
                          {msg.immediateActions.map((a, i) => (
                            <p key={i} className="text-xs sm:text-sm text-[#F2F2F3]">
                              • {a}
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
              <div className="flex items-center gap-2 font-mono text-xs text-[#A3A6AD]">
                <Loader2 className="h-4 w-4 animate-spin text-[#A8A0C8]" />
                <span>CONSULTING SHIELDAI...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {privacyWarning && (
            <div className="mx-4 my-2 p-3 rounded bg-[#D97878]/10 border border-[#D97878]/45 text-xs sm:text-sm text-[#F2F2F3] flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-[#D97878] shrink-0 mt-0.5" />
              <span>{privacyWarning}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-3.5 border-t border-[#343840] flex items-end gap-2.5 bg-[#17191D]"
          >
            <label htmlFor="workspace-shield-ai-input" className="sr-only">
              Ask ShieldAI
            </label>
            <textarea
              id="workspace-shield-ai-input"
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 112)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage(input);
                }
              }}
              placeholder="Ask ShieldAI about a finding, term, or precaution... (Shift+Enter for new line)"
              disabled={isSending}
              className="flex-1 min-h-[44px] max-h-[112px] px-4 py-2.5 rounded border border-[#343840] bg-[#101114] text-[#F2F2F3] text-sm placeholder:text-[#747982] resize-none"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label="Send message to ShieldAI"
              className="h-11 px-4 bg-[#F2F2F3] hover:bg-white disabled:opacity-45 text-[#101114] rounded transition-colors flex items-center gap-1.5 text-sm font-semibold cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ShieldAI;
