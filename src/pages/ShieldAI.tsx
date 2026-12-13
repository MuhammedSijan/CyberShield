import React, { useState, useRef, useEffect } from 'react';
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
} from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { aiService } from '../services/ai/aiService';
import type { ChatMessage } from '../services/ai/aiTypes';
import { ShieldAiIllustration } from '../components/illustrations/CyberIllustrations';
import { CyberShieldLogo } from '../components/common/CyberShieldLogo';

interface AssistantEntry {
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  source?: 'gemini' | 'fallback';
  indicators?: string[];
  recommendations?: string[];
  immediateActions?: string[];
}

const SECRET_LIKE_INPUT =
  /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{35}|sk-(?:proj-)?[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,})/;

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const ShieldAI: React.FC = () => {
  const {
    scans,
    selectedScanForAi,
    setSelectedScanForAi,
    totalScans,
    riskDistribution,
  } = useSecurity();

  const [messages, setMessages] = useState<AssistantEntry[]>(() => [
    {
      role: 'model',
      text: 'I am ShieldAI, your cybersecurity assistant. Select any scan from your history or ask a question about suspicious indicators, technical terms, or report findings. Deterministic risk scores are always set by CyberShield’s rule engine.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [privacyWarning, setPrivacyWarning] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    if (SECRET_LIKE_INPUT.test(trimmed)) {
      setPrivacyWarning(
        'Detected what looks like a private key or API secret in your message. Do not paste raw secrets or passwords into AI chat—use the local API Key & Secret Detector instead.'
      );
      return;
    }

    setPrivacyWarning(null);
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
          indicators: response.indicators,
          recommendations: response.recommendations,
          immediateActions: response.immediateActions,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: 'Unable to reach ShieldAI right now. All deterministic CyberShield analysis tools remain fully operational.',
          timestamp: new Date().toISOString(),
          source: 'fallback',
        },
      ]);
    } finally {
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
    <div className="max-w-6xl mx-auto space-y-6 text-left">
      <div className="cs-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="p-3 rounded-2xl bg-[#EFF6F0] border border-[#DDECE1] w-fit shrink-0">
            <ShieldAiIllustration className="w-12 h-12" />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#31845B]">
              AI-Assisted Explanations
            </span>
            <h2 className="font-display text-3xl font-bold text-[#202A24] tracking-tight">
              ShieldAI Workspace
            </h2>
            <p className="text-sm text-[#68736C] max-w-2xl leading-relaxed">
              Powered by Google Gemini via secured Firebase Cloud Functions. Explains findings, terminology, and reports without altering deterministic risk assessments.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setPrivacyWarning(null);
            setMessages([
              {
                role: 'model',
                text: 'Conversation reset. Select a scan report or ask a cybersecurity question.',
                timestamp: new Date().toISOString(),
              },
            ]);
          }}
          className="h-10 px-4 rounded-xl border border-[#E3E9E3] bg-white hover:bg-[#F0F5F0] text-xs sm:text-sm font-semibold text-[#68736C] hover:text-[#202A24] flex items-center gap-2 w-fit cursor-pointer shrink-0"
        >
          <Trash2 className="h-4 w-4" /> Clear Chat
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Context Selector */}
        <div className="lg:col-span-4 space-y-4">
          <div className="cs-card rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#68736C] flex items-center gap-1.5">
                <FileBarChart2 className="h-4 w-4 text-[#477B60]" />
                <span>Scan Context</span>
              </h3>
              {selectedScanForAi && (
                <button
                  type="button"
                  onClick={() => setSelectedScanForAi(null)}
                  className="text-xs text-[#68736C] hover:text-[#202A24] flex items-center gap-1 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" /> Detach
                </button>
              )}
            </div>

            {selectedScanForAi ? (
              <div className="p-3.5 rounded-xl bg-[#EFF6F0] border border-[#DDECE1] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#202A24]">{selectedScanForAi.toolName}</span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white border border-[#DDECE1] text-[#202A24]">
                    {selectedScanForAi.riskLevel}
                  </span>
                </div>
                <p className="text-xs font-mono text-[#68736C] break-all">
                  {selectedScanForAi.inputSummary}
                </p>
                <p className="text-xs text-[#68736C]">
                  {selectedScanForAi.findings.length} finding(s) • Score {selectedScanForAi.riskScore}/100
                </p>
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-[#68736C] leading-relaxed">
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
                      className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#477B60] bg-[#EFF6F0]'
                          : 'border-[#E3E9E3] bg-white hover:bg-[#F8FAF8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#202A24] truncate">{scan.toolName}</span>
                        <span className="text-[#68736C] shrink-0">{scan.riskScore}/100</span>
                      </div>
                      <p className="text-xs font-mono text-[#68736C] truncate mt-0.5">
                        {scan.inputSummary}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="cs-card rounded-2xl p-5 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
              Suggested Prompts
            </h3>
            <div className="space-y-2">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isSending}
                  onClick={() => void sendMessage(prompt)}
                  className="w-full p-3 rounded-xl bg-[#F8FAF8] hover:bg-[#EFF6F0] border border-[#E3E9E3] hover:border-[#DDECE1] text-left text-xs sm:text-sm text-[#202A24] transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Chat Workspace */}
        <div className="lg:col-span-8 bg-white border border-[#E3E9E3] rounded-2xl shadow-cs-sm flex flex-col h-[600px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E3E9E3] flex items-center justify-between bg-[#F8FAF8]">
            <div className="flex items-center gap-2.5 text-sm font-bold text-[#202A24]">
              <CyberShieldLogo size="sm" className="[&>div]:!h-6 [&>div]:!w-6 [&>div]:!rounded-md" />
              <span>ShieldAI Security Analyst</span>
            </div>
            <span className="text-xs text-[#68736C]">Never overrides risk engine</span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAF8]">
            {messages.map((msg, idx) => {
              const isModel = msg.role === 'model';
              return (
                <div key={idx} className={`flex ${isModel ? 'justify-start' : 'justify-end'}`}>
                  <div className={`flex items-start gap-2.5 max-w-[85%] ${isModel ? '' : 'flex-row-reverse'}`}>
                    <div
                      className={`p-2 rounded-xl shrink-0 border ${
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
                        className={`px-4 py-3 rounded-2xl text-sm leading-relaxed break-words ${
                          isModel
                            ? 'bg-[#EFF6F0] border border-[#DDECE1] text-[#202A24] rounded-tl-sm'
                            : 'bg-white border border-[#E3E9E3] text-[#202A24] rounded-tr-sm shadow-cs-sm'
                        }`}
                      >
                        <p className="whitespace-pre-line">{msg.text}</p>
                        <div className="flex items-center justify-between gap-3 mt-2 text-xs text-[#68736C]">
                          <span>{formatTime(msg.timestamp)}</span>
                          {isModel && msg.source && (
                            <span className="font-medium">
                              Source: {msg.source === 'gemini' ? 'Google Gemini' : 'Deterministic Fallback'}
                            </span>
                          )}
                        </div>
                      </div>

                      {isModel && msg.recommendations && msg.recommendations.length > 0 && (
                        <div className="p-3.5 rounded-xl bg-white border border-[#DDECE1] space-y-1">
                          <span className="text-xs font-semibold text-[#31845B] flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Precautions &amp; Recommendations
                          </span>
                          {msg.recommendations.map((r, i) => (
                            <p key={i} className="text-xs sm:text-sm text-[#68736C]">
                              • {r}
                            </p>
                          ))}
                        </div>
                      )}

                      {isModel && msg.immediateActions && msg.immediateActions.length > 0 && (
                        <div className="p-3.5 rounded-xl bg-[#FDF0F0] border border-[#D65C5C]/35 space-y-1">
                          <span className="text-xs font-semibold text-[#D65C5C] flex items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5" /> Immediate Actions
                          </span>
                          {msg.immediateActions.map((a, i) => (
                            <p key={i} className="text-xs sm:text-sm text-[#202A24]">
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
              <div className="flex items-center gap-2 text-sm text-[#68736C]">
                <Loader2 className="h-4 w-4 animate-spin text-[#477B60]" />
                <span>Consulting ShieldAI...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {privacyWarning && (
            <div className="mx-4 my-2 p-3 rounded-xl bg-[#FDF0F0] border border-[#D65C5C]/35 text-xs sm:text-sm text-[#202A24] flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-[#D65C5C] shrink-0 mt-0.5" />
              <span>{privacyWarning}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-3.5 border-t border-[#E3E9E3] flex items-end gap-2.5 bg-white"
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
              placeholder="Ask ShieldAI about a finding, term, or security precaution... (Shift+Enter for new line)"
              disabled={isSending}
              className="flex-1 min-h-[44px] max-h-[112px] px-4 py-2.5 rounded-xl border border-[#E3E9E3] bg-[#F8FAF8] text-[#202A24] text-sm placeholder:text-[#68736C]/70 resize-none"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label="Send message to ShieldAI"
              className="h-11 px-4 bg-[#477B60] hover:bg-[#3A664F] disabled:opacity-50 text-white rounded-xl transition-colors flex items-center gap-1.5 text-sm font-semibold cursor-pointer disabled:cursor-not-allowed shrink-0"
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
