export type ProviderId =
  | 'virustotal'
  | 'google_safe_browsing'
  | 'urlhaus'
  | 'threatfox'
  | 'phishtank'
  | 'pwned_passwords'
  | 'rdap'
  | 'google_doh'
  | 'abuseipdb'
  | 'alienvault_otx'
  | 'urlscan'
  | 'gemini';

export type ProviderAnalysisType =
  | 'url'
  | 'domain'
  | 'ip'
  | 'file_hash'
  | 'password_prefix'
  | 'ai_explanation';

export type ProviderAvailabilityState =
  | 'available'
  | 'not_configured'
  | 'disabled'
  | 'rate_limited'
  | 'temporarily_unavailable'
  | 'consent_required'
  | 'unsupported_input';

export interface ProviderStatusSnapshot {
  id: ProviderId;
  displayName: string;
  supportedTypes: ProviderAnalysisType[];
  requiresCredentials: boolean;
  secretName: string | null;
  configured: boolean;
  enabled: boolean;
  consentRequired: boolean;
  executionScope: 'backend' | 'browser_k_anonymity';
  timeoutMs: number;
  cacheTtlSeconds: number;
  state: ProviderAvailabilityState;
  statusNote: string;
  attributionNote?: string;
}

export type SignalClassification =
  | 'known_malicious'
  | 'suspicious'
  | 'no_known_threat'
  | 'unavailable'
  | 'rate_limited'
  | 'not_configured'
  | 'unsupported';

export interface NormalizedThreatSignal {
  evidenceId: string;
  providerId: ProviderId;
  providerName: string;
  category: ProviderAnalysisType;
  status: SignalClassification;
  providerState: ProviderAvailabilityState;
  summary: string;
  observedValue?: string;
  maliciousCount?: number;
  suspiciousCount?: number;
  totalEngines?: number;
  limitations: string[];
  recommendedAction?: string;
  details?: Record<string, unknown>;
  timestamp: string;
}

export interface AiExplanationResult {
  available: boolean;
  summary: string;
  explanation: string;
  recommendations: string[];
  immediateActions: string[];
  source: 'gemini' | 'fallback';
  timestamp: string;
}

export interface VtBackendResult {
  success: boolean;
  status: 'completed' | 'not-found' | 'unavailable' | 'timeout' | 'error';
  summary: string;
  maliciousCount: number;
  suspiciousCount: number;
  harmlessCount: number;
  undetectedCount: number;
  totalEngines: number;
  scanDate?: string;
  error?: string;
}

export interface DomainIntelBackendResult {
  status: 'completed' | 'blocked_ssrf' | 'unavailable';
  sanitizedUrl: string;
  dnsResolved?: boolean;
  resolvedIps?: string[];
  ipv6Addresses?: string[];
  cnameRecords?: string[];
  mxRecords?: string[];
  txtRecords?: string[];
  registrar?: string;
  registrationDate?: string;
  expirationDate?: string;
  rdapStatuses?: string[];
  nameservers?: string[];
  ssrfBlocked?: boolean;
  ssrfReason?: string;
  note: string;
}

export interface ShieldAssistantResult {
  available: boolean;
  source: 'gemini' | 'fallback';
  answer: string;
  indicators: string[];
  recommendations: string[];
  immediateActions: string[];
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}
