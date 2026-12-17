import jsQR from 'jsqr';
import type { SecurityAuditResult, SecurityFinding } from './types';
import { assessRisk } from './riskEngine';
import { analyzeUrlSafety } from './urlAnalyzer';
import { analyzePhishingMessage } from './phishingAnalyzer';

export const QR_RULES_VERSION = '2.1.0';

export type QrPayloadType =
  | 'url'
  | 'upi'
  | 'wifi'
  | 'sms'
  | 'email'
  | 'tel'
  | 'vcard'
  | 'crypto'
  | 'deep-link'
  | 'text'
  | 'unknown';

export interface DecodedQrPayload {
  payloadType: QrPayloadType;
  rawContent: string;
  normalizedUrl?: string;
  metadata?: Record<string, string>;
}

const APP_DEEP_LINK_SCHEMES = new Set([
  'intent:',
  'whatsapp:',
  'tg:',
  'paytmmp:',
  'phonepe:',
  'tez:',
  'gpay:',
  'market:',
  'itms-apps:',
  'fb:',
  'instagram:',
  'discord:',
  'slack:',
]);

export function decodeQrFromImageData(imageData: ImageData): string | null {
  try {
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'attemptBoth',
    });
    return code?.data ?? null;
  } catch {
    return null;
  }
}

export async function decodeQrFromFile(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const maxDim = 1200;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          resolve(decodeQrFromImageData(imageData));
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = String(reader.result || '');
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

function parseWifiFields(raw: string): Record<string, string> {
  const meta: Record<string, string> = {};
  const body = raw.replace(/^WIFI:/i, '');
  for (const part of body.split(';')) {
    const idx = part.indexOf(':');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).toUpperCase();
    const val = part.slice(idx + 1);
    if (key === 'S') meta.ssid = val;
    else if (key === 'T') meta.encryption = val || 'NONE';
    else if (key === 'P') meta.hasPassword = val ? 'yes (redacted)' : 'no';
    else if (key === 'H') meta.hidden = val;
  }
  return meta;
}

function parseUpiFields(raw: string): Record<string, string> {
  const meta: Record<string, string> = {};
  try {
    const queryIdx = raw.indexOf('?');
    const params = new URLSearchParams(queryIdx >= 0 ? raw.slice(queryIdx + 1) : '');
    for (const [k, v] of params.entries()) {
      if (v) meta[k] = v;
    }
  } catch {
    // ignore malformed parameters
  }
  return meta;
}

function hasDisallowedControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if ((code >= 0x00 && code <= 0x08) || (code >= 0x0e && code <= 0x1f)) {
      return true;
    }
  }
  return false;
}

export function categorizeQrPayload(content: string): DecodedQrPayload {
  const trimmed = content.trim();
  if (!trimmed || hasDisallowedControlChars(trimmed)) {
    return { payloadType: 'unknown', rawContent: trimmed };
  }

  const lower = trimmed.toLowerCase();

  if (lower.startsWith('upi://pay')) {
    return {
      payloadType: 'upi',
      rawContent: trimmed,
      metadata: parseUpiFields(trimmed),
    };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return {
      payloadType: 'url',
      rawContent: trimmed,
      normalizedUrl: trimmed,
    };
  }

  if (/^wifi:/i.test(trimmed)) {
    return {
      payloadType: 'wifi',
      rawContent: trimmed,
      metadata: parseWifiFields(trimmed),
    };
  }

  if (/^(sms|smsto):/i.test(trimmed)) {
    const rest = trimmed.replace(/^(sms|smsto):/i, '');
    const [target, query] = rest.split('?');
    const params = new URLSearchParams(query || '');
    return {
      payloadType: 'sms',
      rawContent: trimmed,
      metadata: {
        recipient: target.split(':')[0] || '(unspecified)',
        body: params.get('body') || rest.split(':').slice(1).join(':') || '',
      },
    };
  }

  if (/^mailto:/i.test(trimmed)) {
    const rest = trimmed.slice(7);
    const [recipient, query] = rest.split('?');
    const params = new URLSearchParams(query || '');
    return {
      payloadType: 'email',
      rawContent: trimmed,
      metadata: {
        recipient: recipient || '(unspecified)',
        subject: params.get('subject') || '',
        body: params.get('body') || '',
      },
    };
  }

  if (/^matmsg:/i.test(trimmed)) {
    const to = trimmed.match(/TO:([^;]*)/i)?.[1] || '';
    const sub = trimmed.match(/SUB:([^;]*)/i)?.[1] || '';
    const body = trimmed.match(/BODY:([^;]*)/i)?.[1] || '';
    return {
      payloadType: 'email',
      rawContent: trimmed,
      metadata: { recipient: to, subject: sub, body },
    };
  }

  if (/^tel:/i.test(trimmed)) {
    return {
      payloadType: 'tel',
      rawContent: trimmed,
      metadata: { phone: trimmed.slice(4) },
    };
  }

  if (/^begin:vcard/i.test(trimmed)) {
    const org = trimmed.match(/^ORG:(.*)$/im)?.[1]?.trim() || '';
    const fn = trimmed.match(/^FN:(.*)$/im)?.[1]?.trim() || '';
    const urlMatch = trimmed.match(/^URL(?:;[^:]*)?:(.*)$/im)?.[1]?.trim() || '';
    return {
      payloadType: 'vcard',
      rawContent: trimmed,
      metadata: { name: fn, org, embeddedUrl: urlMatch },
    };
  }

  if (/^(bitcoin|ethereum|solana|litecoin|monero|tron):/i.test(trimmed)) {
    const colon = trimmed.indexOf(':');
    const scheme = trimmed.slice(0, colon).toLowerCase();
    const rest = trimmed.slice(colon + 1);
    const [address, query] = rest.split('?');
    return {
      payloadType: 'crypto',
      rawContent: trimmed,
      metadata: {
        currency: scheme,
        address: address || '(empty)',
        query: query || '',
      },
    };
  }

  const schemeMatch = lower.match(/^([a-z][a-z0-9+.-]{1,24}:)/);
  if (schemeMatch && APP_DEEP_LINK_SCHEMES.has(schemeMatch[1])) {
    return {
      payloadType: 'deep-link',
      rawContent: trimmed,
      metadata: { scheme: schemeMatch[1].replace(':', '') },
    };
  }

  // Bare domain heuristic without spaces (e.g. "example.com/login")
  if (
    !trimmed.includes(' ') &&
    /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed) &&
    !/^\d+\.\d+$/.test(trimmed)
  ) {
    return {
      payloadType: 'url',
      rawContent: trimmed,
      normalizedUrl: `https://${trimmed}`,
    };
  }

  return { payloadType: 'text', rawContent: trimmed };
}

function sanitizeQrSummary(categorized: DecodedQrPayload): string {
  if (categorized.payloadType === 'wifi') {
    const ssid = categorized.metadata?.ssid || '(hidden)';
    const enc = categorized.metadata?.encryption || 'unknown';
    return `Wi-Fi QR: SSID="${ssid}", Auth=${enc} (PSK redacted)`;
  }
  if (categorized.payloadType === 'upi') {
    const pa = categorized.metadata?.pa || '(missing payee)';
    const am = categorized.metadata?.am ? ` Amount=${categorized.metadata.am}` : '';
    return `UPI QR: Payee=${pa}${am}`;
  }
  const s = categorized.rawContent;
  return s.length > 75 ? `${s.slice(0, 72)}...` : s;
}

export function analyzeQrSafety(decodedContent: string): SecurityAuditResult {
  const categorized = categorizeQrPayload(decodedContent);
  const safeInputSummary = sanitizeQrSummary(categorized);
  const findings: SecurityFinding[] = [];
  const limitations: string[] = [
    'QR code decoding and payload inspection ran strictly in browser memory without automatically opening apps, URLs, or payment flows.',
  ];
  const recommendedActions: string[] = [];

  if (categorized.payloadType === 'unknown') {
    return {
      toolId: 'qr-scanner',
      toolName: 'QR Code Safety Checker',
      inputType: 'qr',
      assessmentKind: 'threat',
      inputSummary: safeInputSummary || 'Empty / Unreadable QR Payload',
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      displayClassification: 'Analysis failed',
      riskScore: 0,
      confidence: 0,
      ruleEngineVersion: QR_RULES_VERSION,
      checkCoverage: { completed: ['QR payload decoding'], unavailable: [], notApplicable: ['URL reputation'] },
      findings: [
        {
          id: 'qr_unknown_payload',
          ruleId: 'qr.payload.unknown',
          ruleVersion: QR_RULES_VERSION,
          category: 'qr',
          title: 'Unrecognized or Binary QR Payload',
          description: 'Payload was empty or contained non-printable binary bytes.',
          severity: 'info',
          source: 'deterministic',
        },
      ],
      recommendedActions: ['Verify the source before scanning non-standard binary QR payloads with external apps.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Not applicable',
      timestamp: new Date().toISOString(),
      errorReason: 'Empty or unsupported binary QR payload',
    };
  }

  // 1. URL QR -> Delegate directly to full URL safety engine
  if (categorized.payloadType === 'url' && categorized.normalizedUrl) {
    const urlAudit = analyzeUrlSafety(categorized.normalizedUrl);
    return {
      ...urlAudit,
      toolId: 'qr-scanner',
      toolName: 'QR Code Safety Checker',
      inputType: 'qr',
      ruleEngineVersion: QR_RULES_VERSION,
      analysisLimitations: [
        ...limitations,
        ...urlAudit.analysisLimitations,
      ],
      rawDetails: {
        ...(urlAudit.rawDetails || {}),
        payloadType: 'url',
        normalizedUrl: categorized.normalizedUrl,
        decodedLength: categorized.rawContent.length,
      },
    };
  }

  // 2. UPI Payment URI Inspection (static inspection only—no transaction initiated)
  if (categorized.payloadType === 'upi') {
    const meta = categorized.metadata || {};
    const payee = meta.pa || '';
    const payeeName = meta.pn || '(unspecified)';
    const amount = meta.am || '';
    const note = meta.tn || '';

    findings.push({
      id: 'qr_upi_payment',
      ruleId: 'qr.upi.payment_request',
      ruleVersion: QR_RULES_VERSION,
      category: 'qr',
      title: 'UPI Payment Request Decoded',
      description: `Decodes a payment initiation URI to "${payeeName}" (${payee || 'missing VPA'}). Scanning a UPI QR initiates an outgoing payment unless explicitly marked otherwise.`,
      severity: amount ? 'medium' : 'low',
      source: 'deterministic',
      weight: amount ? 24 : 12,
      evidence: `pa=${payee || 'none'}${amount ? `, am=${amount} ${meta.cu || 'INR'}` : ''}`,
      remediation: 'Confirm the merchant/recipient name and amount inside your banking app before entering a UPI PIN.',
    });

    if (note) {
      const noteCheck = analyzePhishingMessage(note);
      if (noteCheck.findings.length > 0) {
        findings.push({
          id: 'qr_upi_scam_note',
          ruleId: 'qr.upi.suspicious_note',
          ruleVersion: QR_RULES_VERSION,
          category: 'qr',
          title: 'Deceptive Transaction Note in UPI QR',
          description: 'UPI transaction note contains cashback/refund or KYC coercion language used in collect/QR scams.',
          severity: 'high',
          source: 'heuristic',
          weight: 42,
          evidence: note,
          remediation: 'Remember: receiving money or refunds NEVER requires scanning a QR code or entering a UPI PIN.',
        });
      }
    }

    recommendedActions.push('Never enter your UPI PIN or scan a QR code to "receive" prize money or cashback.');
    recommendedActions.push('Verify payee VPA and fixed amount before authorizing payment.');
    limitations.push('UPI payee VPA ownership cannot be verified against NPCI bank registries offline.');
  }

  // 3. Wi-Fi QR Inspection (never store raw Wi-Fi password in findings)
  else if (categorized.payloadType === 'wifi') {
    const ssid = categorized.metadata?.ssid || '(hidden)';
    const enc = (categorized.metadata?.encryption || 'NONE').toUpperCase();
    const isWeak = enc === 'NOPASS' || enc === 'NONE' || enc === 'WEP';

    findings.push({
      id: 'qr_wifi_config',
      ruleId: 'qr.wifi.network_config',
      ruleVersion: QR_RULES_VERSION,
      category: 'qr',
      title: isWeak ? `Insecure Wi-Fi QR Profile (${enc})` : `Wi-Fi Network Provisioning QR (${enc})`,
      description: isWeak
        ? `Provisions device connection to SSID "${ssid}" using weak or unencrypted authentication (${enc}).`
        : `Provisions device connection to SSID "${ssid}" using ${enc} (Wi-Fi passphrase redacted for privacy).`,
      severity: isWeak ? 'medium' : 'info',
      source: 'deterministic',
      weight: isWeak ? 22 : 0,
      evidence: `SSID=${ssid}, Encryption=${enc}`,
      remediation: isWeak
        ? 'Avoid joining open or WEP Wi-Fi networks for sensitive banking/login traffic.'
        : 'Confirm the physical Wi-Fi placard is genuine and not an evil-twin sticker placed over a venue sign.',
    });
    recommendedActions.push('Inspect physical QR stickers carefully for tampering before joining venue Wi-Fi.');
  }

  // 4. SMS or Email QR -> Run body/subject through phishing analyzer + warn about prefilled outbound trigger
  else if (categorized.payloadType === 'sms' || categorized.payloadType === 'email') {
    const meta = categorized.metadata || {};
    const combinedText = `${meta.subject || ''}\n${meta.body || ''}`.trim();
    findings.push({
      id: 'qr_outbound_message_trigger',
      ruleId: `qr.${categorized.payloadType}.outbound_trigger`,
      ruleVersion: QR_RULES_VERSION,
      category: 'qr',
      title: `Pre-Filled ${categorized.payloadType.toUpperCase()} Action QR`,
      description: `Scanning opens your messaging/mail client addressed to "${meta.recipient}". Attackers use prefilled SMS QRs to enroll numbers in premium SMS or SIM-swap prompts.`,
      severity: 'low',
      source: 'deterministic',
      weight: 10,
      evidence: `Recipient: ${meta.recipient}`,
      remediation: 'Inspect recipient address and pre-filled message body carefully before sending.',
    });

    if (combinedText) {
      const phish = analyzePhishingMessage(combinedText);
      for (const f of phish.findings) {
        findings.push(f);
      }
    }
    recommendedActions.push('Never send an automated pre-filled SMS to unfamiliar shortcodes without verifying the cost and recipient.');
  }

  // 5. Telephone QR
  else if (categorized.payloadType === 'tel') {
    const phone = categorized.metadata?.phone || '';
    findings.push({
      id: 'qr_tel_call',
      ruleId: 'qr.tel.dial_prompt',
      ruleVersion: QR_RULES_VERSION,
      category: 'qr',
      title: 'Telephone Dialer QR Decoded',
      description: `Prompts your phone dialer to call "${phone}". Attackers plant sticker QRs pointing to fake support or premium toll numbers.`,
      severity: 'info',
      source: 'deterministic',
      weight: 0,
      evidence: phone,
      remediation: 'Verify customer support phone numbers against the official organization website before calling.',
    });
    recommendedActions.push('Cross-check the phone number against an official directory before dialing.');
  }

  // 6. vCard Contact QR (inspect embedded URL if present)
  else if (categorized.payloadType === 'vcard') {
    const embeddedUrl = categorized.metadata?.embeddedUrl || '';
    findings.push({
      id: 'qr_vcard_contact',
      ruleId: 'qr.vcard.contact_record',
      ruleVersion: QR_RULES_VERSION,
      category: 'qr',
      title: 'vCard Contact Profile Decoded',
      description: `Contains contact details for "${categorized.metadata?.name || 'unnamed contact'}".`,
      severity: 'info',
      source: 'deterministic',
      weight: 0,
      evidence: categorized.metadata?.org || categorized.metadata?.name || 'vCard record',
    });

    if (embeddedUrl) {
      const urlAudit = analyzeUrlSafety(embeddedUrl);
      for (const f of urlAudit.findings) {
        findings.push(f);
      }
    }
    recommendedActions.push('Review any embedded website inside a contact card before opening it.');
  }

  // 7. Cryptocurrency URI
  else if (categorized.payloadType === 'crypto') {
    findings.push({
      id: 'qr_crypto_uri',
      ruleId: 'qr.crypto.wallet_uri',
      ruleVersion: QR_RULES_VERSION,
      category: 'qr',
      title: `${(categorized.metadata?.currency || 'Crypto').toUpperCase()} Wallet / Payment URI`,
      description: 'Decodes an irreversible cryptocurrency transfer URI. Always double-check full wallet characters in case of QR sticker swapping.',
      severity: 'low',
      source: 'deterministic',
      weight: 10,
      evidence: `Address: ${categorized.metadata?.address || '(unknown)'}`,
      remediation: 'Verify first and last 6 characters of the wallet address with the recipient out-of-band.',
    });
    recommendedActions.push('Cryptocurrency transfers are irreversible; confirm wallet ownership out-of-band.');
  }

  // 8. App Deep-Link / Android Intent URI
  else if (categorized.payloadType === 'deep-link') {
    const scheme = categorized.metadata?.scheme || 'custom';
    const isIntent = scheme === 'intent';
    findings.push({
      id: 'qr_app_deep_link',
      ruleId: 'qr.deeplink.custom_scheme',
      ruleVersion: QR_RULES_VERSION,
      category: 'qr',
      title: isIntent ? 'Android Intent URI Deep Link' : `Application Deep Link (${scheme}://)`,
      description: isIntent
        ? 'Uses an `intent://` URI that can invoke specific Android application components or custom fallback URLs.'
        : `Invokes an installed third-party application via custom URI scheme \`${scheme}://\`.`,
      severity: isIntent ? 'medium' : 'low',
      source: 'deterministic',
      weight: isIntent ? 26 : 12,
      evidence: `Scheme: ${scheme}://`,
      remediation: 'Confirm you intended to launch this application and review any embedded fallback URLs before continuing.',
    });
    recommendedActions.push('Do not approve custom app deep links originating from untrusted posters or messages.');
  }

  // 9. Plain Text -> Run through phishing/scam detector
  else {
    const phishAudit = analyzePhishingMessage(categorized.rawContent);
    for (const f of phishAudit.findings) {
      findings.push(f);
    }
    recommendedActions.push(...phishAudit.recommendedActions);
  }

  const assessed = assessRisk({
    findings,
    completedChecks: [`QR payload classification (${categorized.payloadType})`, 'Static scheme & lure inspection'],
    notApplicableChecks: ['VirusTotal URL lookup (non-URL payload)', 'Automatic link execution'],
    externalVerification: {
      provider: 'None',
      status: 'not-applicable',
      summary: 'Local payload classification & safety check (no external lookup).',
    },
  });

  return {
    toolId: 'qr-scanner',
    toolName: 'QR Code Safety Checker',
    inputType: 'qr',
    assessmentKind: 'threat',
    inputSummary: safeInputSummary,
    overallStatus: assessed.overallStatus,
    riskLevel: assessed.riskLevel,
    displayClassification: assessed.displayClassification,
    riskScore: assessed.riskScore,
    confidence: assessed.confidence,
    ruleEngineVersion: QR_RULES_VERSION,
    checkCoverage: assessed.checkCoverage,
    findings,
    recommendedActions:
      recommendedActions.length > 0
        ? Array.from(new Set(recommendedActions))
        : ['Verify the physical or digital origin of the QR code before trusting its contents.'],
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    externalVerificationStatus: 'Local payload classification & safety check (no external lookup)',
    timestamp: new Date().toISOString(),
    rawDetails: {
      payloadType: categorized.payloadType,
      metadata: categorized.metadata,
      decodedLength: categorized.rawContent.length,
      scoreBreakdown: assessed.scoreBreakdown,
    },
  };
}
