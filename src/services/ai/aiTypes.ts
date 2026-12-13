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
  registrar?: string;
  registrationDate?: string;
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
