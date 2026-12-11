import jsQR from 'jsqr';
import type { SecurityAuditResult, SecurityFinding } from './types';
import { analyzeUrlSafety } from './urlAnalyzer';

export interface DecodedQrPayload {
  rawContent: string;
  payloadType: 'url' | 'wifi' | 'crypto' | 'vcard' | 'text';
  formattedSummary: string;
}

/**
 * Parses and categorizes decoded QR payload
 */
export function categorizeQrPayload(content: string): DecodedQrPayload {
  const trimmed = content.trim();

  // Check URL
  if (/^https?:\/\//i.test(trimmed) || /^[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(trimmed)) {
    return {
      rawContent: trimmed,
      payloadType: 'url',
      formattedSummary: `Web Destination: ${trimmed.length > 50 ? `${trimmed.substring(0, 47)}...` : trimmed}`
    };
  }

  // Check Wi-Fi configuration (WIFI:S:MyNetwork;T:WPA;P:MyPassword;;)
  if (/^WIFI:/i.test(trimmed)) {
    const ssidMatch = trimmed.match(/S:([^;]+)/i);
    const ssid = ssidMatch ? ssidMatch[1] : 'Unknown';
    return {
      rawContent: trimmed,
      payloadType: 'wifi',
      formattedSummary: `Wi-Fi Network Configuration (SSID: ${ssid})`
    };
  }

  // Check Cryptocurrency address (e.g. bitcoin:..., ethereum:...)
  if (/^(bitcoin|ethereum|solana|litecoin):/i.test(trimmed) || /^(0x[a-fA-F0-9]{40}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})/i.test(trimmed)) {
    return {
      rawContent: trimmed,
      payloadType: 'crypto',
      formattedSummary: `Cryptocurrency Wallet Address: ${trimmed.substring(0, 24)}...`
    };
  }

  // Check vCard contact
  if (/^BEGIN:VCARD/i.test(trimmed)) {
    const fnMatch = trimmed.match(/FN:([^\r\n]+)/i);
    const name = fnMatch ? fnMatch[1] : 'Contact';
    return {
      rawContent: trimmed,
      payloadType: 'vcard',
      formattedSummary: `vCard Contact Profile (${name})`
    };
  }

  return {
    rawContent: trimmed,
    payloadType: 'text',
    formattedSummary: `Plain Text String (${trimmed.length} characters)`
  };
}

/**
 * Decodes QR code from an HTML Image Element or HTML Canvas Element
 */
export function decodeQrFromImageData(imageData: ImageData): string | null {
  const code = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth'
  });
  return code ? code.data : null;
}

/**
 * Decodes QR code from an image File object
 */
export async function decodeQrFromFile(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0, img.width, img.height);

        try {
          const imageData = ctx.getImageData(0, 0, img.width, img.height);
          const result = decodeQrFromImageData(imageData);
          resolve(result);
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

/**
 * Evaluates decoded QR code content and generates unified SecurityAuditResult
 */
export function analyzeQrSafety(decodedContent: string): SecurityAuditResult {
  const limitations: string[] = [
    'QR optical decode and payload evaluation performed locally in browser memory.',
    'Decoded destinations are not visited automatically to prevent drive-by attacks.'
  ];

  const categorized = categorizeQrPayload(decodedContent);

  // If payload is a URL, pipe into our shared URL analyzer!
  if (categorized.payloadType === 'url') {
    const urlResult = analyzeUrlSafety(categorized.rawContent);

    // Adapt to QR tool context
    const findings: SecurityFinding[] = [
      {
        id: 'qr_redirection_payload',
        title: 'QR Code Contains Web Redirection URL',
        description: 'Scanning this QR code on a mobile device prompts the browser to open the target destination. Review the verified domain before visiting.',
        severity: urlResult.riskLevel === 'High risk' ? 'high' : 'info',
        source: 'deterministic',
        evidence: categorized.rawContent
      },
      ...urlResult.findings
    ];

    return {
      ...urlResult,
      toolId: 'qr-scanner',
      toolName: 'QR Code Safety Scanner',
      inputType: 'qr',
      inputSummary: categorized.formattedSummary,
      findings,
      recommendedActions: [
        'Inspect the destination domain shown above before opening on your mobile device.',
        ...urlResult.recommendedActions
      ],
      analysisLimitations: limitations
    };
  }

  // Non-URL Payloads (Wi-Fi, Crypto, Plain Text, vCard)
  const findings: SecurityFinding[] = [];

  if (categorized.payloadType === 'wifi') {
    findings.push({
      id: 'qr_wifi_credentials',
      title: 'Wi-Fi Network Configuration Payload',
      description: 'The QR code contains network credentials for an automated wireless connection.',
      severity: 'info',
      source: 'deterministic',
      evidence: categorized.formattedSummary
    });
  } else if (categorized.payloadType === 'crypto') {
    findings.push({
      id: 'qr_crypto_address',
      title: 'Cryptocurrency Wallet Address',
      description: 'The QR code contains a public cryptocurrency payment key. Verify the full address matches your intended recipient before sending funds.',
      severity: 'low',
      source: 'deterministic',
      evidence: categorized.rawContent
    });
  } else {
    findings.push({
      id: 'qr_static_text',
      title: 'Static Plain Text Payload',
      description: 'The QR code contains static text that does not prompt automatic network connections or web redirection.',
      severity: 'info',
      source: 'deterministic',
      evidence: categorized.formattedSummary
    });
  }

  return {
    toolId: 'qr-scanner',
    toolName: 'QR Code Safety Scanner',
    inputType: 'qr',
    inputSummary: categorized.formattedSummary,
    overallStatus: 'clean',
    riskLevel: 'No obvious risk detected',
    riskScore: 0,
    confidence: 90,
    findings,
    recommendedActions: [
      'Payload decoded successfully.',
      'Review decoded contents above before copying or executing.'
    ],
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    timestamp: new Date().toISOString(),
    rawDetails: {
      rawContent: decodedContent,
      payloadType: categorized.payloadType
    }
  };
}
