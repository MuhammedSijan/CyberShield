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
  source?: 'gemini' | 'fallback';
  indicators?: string[];
  recommendations?: string[];
  immediateActions?: string[];
}

const SECRET_LIKE_INPUT =
  /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{35}|sk-(?:proj-)?[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,})/;

export const ShieldAI: React.FC = () => {
  const {
    scans,
    selectedScanForAi,
    setSelectedScanForAi,
    totalScans,
    riskDistribution,
  } = useSecurity();

  const [messages, setMessages] = useState<AssistantEntry[]>([
    {
      role: 'model',
      text: 'I am ShieldAI, your cybersecurity assistant. Select any scan from your history or ask a question about suspicious indicators, technical terms, or report findings. Deterministic risk scores are always set by CyberShield’s rule engine.',
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [privacyWarning, setPrivacyWarning] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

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
      <div className="cs-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="p-3 rounded-2xl bg-cs-lavender border border-cs-border w-fit shrink-0">
            <ShieldAiIllustration className="w-14 h-14" />
          </div>
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-cs-teal">
              AI-Assisted Explanations
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-cs-ink tracking-tight">
              ShieldAI Workspace
            </h2>
            <p className="text-xs sm:text-sm text-cs-inkMuted max-w-2xl">
              Powered by Google Gemini via secured Firebase Cloud Functions. Explains findings, terminology, and reports without altering deterministic risk assessments.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setMessages([
              {
                role: 'model',
                text: 'Conversation reset. Select a scan report or ask a cybersecurity question.',
              },
            ])
          }
          className="px-3.5 py-2 rounded-xl border border-cs-border hover:bg-cs-surfaceAlt text-xs font-bold text-cs-inkMuted flex items-center gap-1.5 w-fit cursor-pointer shrink-0"
        >
          <Trash2 className="h-3.5 w-3.5" /> Clear Chat
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Context Selector */}
        <div className="lg:col-span-4 space-y-4">
          <div className="cs-card rounded-3xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cs-inkMuted flex items-center gap-1.5">
                <FileBarChart2 className="h-3.5 w-3.5 text-cs-cobalt" />
                <span>Scan Context</span>
              </h3>
              {selectedScanForAi && (
                <button
                  type="button"
                  onClick={() => setSelectedScanForAi(null)}
                  className="text-[11px] text-cs-inkMuted hover:text-cs-ink flex items-center gap-0.5 cursor-pointer"
                >
                  <X className="h-3 w-3" /> Detach
                </button>
              )}
            </div>

            {selectedScanForAi ? (
              <div className="p-3.5 rounded-2xl bg-cs-lavender/70 border border-cs-border space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-cs-ink">{selectedScanForAi.toolName}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cs-surface border border-cs-border text-cs-ink">
                    {selectedScanForAi.riskLevel}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-cs-inkMuted break-all">
                  {selectedScanForAi.inputSummary}
                </p>
                <p className="text-[11px] text-cs-inkMuted">
                  {selectedScanForAi.findings.length} finding(s) • Score {selectedScanForAi.riskScore}/100
                </p>
              </div>
            ) : (
              <p className="text-xs text-cs-inkMuted">
                Attach a URL, phishing, QR, or file scan below for contextual explanation. Password and secret scans are excluded for privacy.
              </p>
            )}

            {eligibleScans.length > 0 && (
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {eligibleScans.slice(0, 8).map((scan) => {
                  const active = selectedScanForAi?.id === scan.id;
                  return (
                    <button
                      key={scan.id}
                      type="button"
                      onClick={() => setSelectedScanForAi(scan)}
                      className={`w-full p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-cs-cobalt bg-cs-lavender/60'
                          : 'border-cs-border hover:bg-cs-surfaceAlt'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-cs-ink truncate">{scan.toolName}</span>
                        <span className="text-cs-inkMuted shrink-0">{scan.riskScore}/100</span>
                      </div>
                      <p className="text-[11px] font-mono text-cs-inkMuted truncate mt-0.5">
                        {scan.inputSummary}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="cs-card rounded-3xl p-5 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cs-inkMuted">
              Suggested Prompts
            </h3>
            <div className="space-y-1.5">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isSending}
                  onClick={() => void sendMessage(prompt)}
                  className="w-full p-2.5 rounded-xl bg-cs-bg hover:bg-cs-lavender/60 border border-cs-border text-left text-xs text-cs-ink transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Chat Workspace */}
        <div className="lg:col-span-8 cs-card rounded-3xl flex flex-col h-[600px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-cs-border flex items-center justify-between bg-cs-lavender/50">
            <div className="flex items-center gap-2 text-xs font-bold text-cs-ink">
              <CyberShieldLogo size="sm" className="!h-5 !w-5" />
              <span>ShieldAI Security Analyst</span>
            </div>
            <span className="text-[11px] text-cs-inkMuted">Never overrides risk engine</span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-cs-bg/50">
            {messages.map((msg, idx) => {
              const isModel = msg.role === 'model';
              return (
                <div key={idx} className={`flex ${isModel ? 'justify-start' : 'justify-end'}`}>
                  <div className={`flex items-start gap-2.5 max-w-[88%] ${isModel ? '' : 'flex-row-reverse'}`}>
                    <div
                      className={`p-2 rounded-xl shrink-0 border border-cs-border ${
                        isModel ? 'bg-cs-lavender text-cs-cobalt' : 'bg-cs-surface text-cs-ink'
                      }`}
                    >
                      {isModel ? (
                        <CyberShieldLogo size="sm" className="!h-4 !w-4" />
                      ) : (
                        <UserIcon className="h-4 w-4" />
                      )}
                    </div>

                    <div className="space-y-2">
                      <div
                        className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                          isModel
                            ? 'bg-cs-surface border border-cs-border text-cs-ink'
                            : 'bg-cs-cobalt text-white'
                        }`}
                      >
                        <p className="whitespace-pre-line">{msg.text}</p>
                        {isModel && msg.source && (
                          <span className="block mt-2 text-[10px] font-mono opacity-65">
                            Source: {msg.source === 'gemini' ? 'Google Gemini' : 'Deterministic Fallback'}
                          </span>
                        )}
                      </div>

                      {isModel && msg.recommendations && msg.recommendations.length > 0 && (
                        <div className="p-3 rounded-2xl bg-cs-teal/12 border border-cs-teal/35 space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-cs-teal flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Precautions &amp; Recommendations
                          </span>
                          {msg.recommendations.map((r, i) => (
                            <p key={i} className="text-xs text-cs-ink">
                              • {r}
                            </p>
                          ))}
                        </div>
                      )}

                      {isModel && msg.immediateActions && msg.immediateActions.length > 0 && (
                        <div className="p-3 rounded-2xl bg-cs-coral/15 border border-cs-coral/40 space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-cs-coral flex items-center gap-1">
                            <AlertTriangle className="h-3.5 w-3.5" /> Immediate Actions
                          </span>
                          {msg.immediateActions.map((a, i) => (
                            <p key={i} className="text-xs text-cs-ink">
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
              <div className="flex items-center gap-2 text-xs text-cs-inkMuted">
                <Loader2 className="h-4 w-4 animate-spin text-cs-cobalt" />
                <span>Consulting ShieldAI...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {privacyWarning && (
            <div className="mx-4 mb-2 p-3 rounded-2xl bg-cs-coral/15 border border-cs-coral/40 text-xs text-cs-ink flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-cs-coral shrink-0 mt-0.5" />
              <span>{privacyWarning}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-3.5 border-t border-cs-border flex gap-2.5 bg-cs-surface"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask ShieldAI about a finding, term, or security precaution..."
              disabled={isSending}
              className="flex-1 px-4 py-2.5 rounded-xl border border-cs-border bg-cs-bg text-cs-ink text-xs sm:text-sm"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label="Send message to ShieldAI"
              className="px-4 py-2.5 bg-cs-cobalt hover:bg-cs-cobaltHover disabled:opacity-50 text-white rounded-xl transition-colors flex items-center gap-1.5 text-xs font-bold cursor-pointer"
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
