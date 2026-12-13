import jsQR from 'jsqr';
import type { SecurityAuditResult, SecurityFinding } from './types';
import { analyzeUrlSafety } from './urlAnalyzer';
import { assessRisk } from './riskEngine';

export interface DecodedQrPayload {
  rawContent: string;
  payloadType: 'url' | 'wifi' | 'crypto' | 'vcard' | 'text';
  formattedSummary: string;
}

export function categorizeQrPayload(content: string): DecodedQrPayload {
  const trimmed = content.trim();

  if (/^https?:\/\//i.test(trimmed) || /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(trimmed)) {
    return {
      rawContent: trimmed,
      payloadType: 'url',
      formattedSummary: `Web Destination: ${trimmed.length > 55 ? `${trimmed.substring(0, 52)}...` : trimmed}`,
    };
  }

  if (/^WIFI:/i.test(trimmed)) {
    const ssidMatch = trimmed.match(/S:([^;]+)/i);
    const ssid = ssidMatch ? ssidMatch[1] : 'Unknown';
    return {
      rawContent: trimmed,
      payloadType: 'wifi',
      formattedSummary: `Wi-Fi Network Configuration (SSID: ${ssid})`,
    };
  }

  if (/^(bitcoin|ethereum|solana|litecoin):/i.test(trimmed) || /^(0x[a-fA-F0-9]{40}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/i.test(trimmed)) {
    return {
      rawContent: trimmed,
      payloadType: 'crypto',
      formattedSummary: `Cryptocurrency Wallet Address: ${trimmed.substring(0, 26)}...`,
    };
  }

  if (/^BEGIN:VCARD/i.test(trimmed)) {
    const fnMatch = trimmed.match(/FN:([^\r\n]+)/i);
    const name = fnMatch ? fnMatch[1] : 'Contact';
    return {
      rawContent: trimmed,
      payloadType: 'vcard',
      formattedSummary: `vCard Contact Profile (${name})`,
    };
  }

  return {
    rawContent: trimmed,
    payloadType: 'text',
    formattedSummary: `Plain Text String (${trimmed.length} characters)`,
  };
}

export function decodeQrFromImageData(imageData: ImageData): string | null {
  const code = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return code ? code.data : null;
}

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
          resolve(decodeQrFromImageData(imageData));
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

export function analyzeQrSafety(decodedContent: string): SecurityAuditResult {
  const limitations: string[] = [
    'QR optical decoding and payload parsing run 100% locally in browser memory.',
    'Decoded URLs are NEVER opened automatically to protect against drive-by redirects or phishing.',
  ];

  const categorized = categorizeQrPayload(decodedContent);

  if (categorized.payloadType === 'url') {
    const urlResult = analyzeUrlSafety(categorized.rawContent);

    const findings: SecurityFinding[] = [
      {
        id: 'qr_redirection_payload',
        title: 'QR Code Contains Web Redirection URL',
        description: 'Scanning this QR code prompts a device browser to open the destination URL shown below. Inspect the apex domain before visiting.',
        severity: urlResult.riskLevel === 'High risk' || urlResult.riskLevel === 'Confirmed malicious' ? 'high' : 'info',
        source: 'deterministic',
        evidence: categorized.rawContent,
      },
      ...urlResult.findings,
    ];

    const assessed = assessRisk({
      findings,
      isFailed: urlResult.overallStatus === 'failed',
      externalVerification: urlResult.externalVerification,
    });

    return {
      ...urlResult,
      toolId: 'qr-scanner',
      toolName: 'QR Code Safety Checker',
      inputType: 'qr',
      inputSummary: categorized.formattedSummary,
      overallStatus: assessed.overallStatus,
      riskLevel: assessed.riskLevel,
      riskScore: assessed.riskScore,
      confidence: assessed.confidence,
      findings,
      recommendedActions: [
        'Review the decoded destination URL carefully before opening it on your device.',
        ...urlResult.recommendedActions,
      ],
      analysisLimitations: limitations,
      rawDetails: {
        ...(urlResult.rawDetails || {}),
        rawContent: decodedContent,
        payloadType: categorized.payloadType,
      },
    };
  }

  const findings: SecurityFinding[] = [];
  if (categorized.payloadType === 'wifi') {
    findings.push({
      id: 'qr_wifi_credentials',
      title: 'Wi-Fi Network Configuration Payload',
      description: 'Contains wireless network SSID and credentials for automatic connection. Verify you trust the network owner before joining.',
      severity: 'low',
      source: 'deterministic',
      evidence: categorized.formattedSummary,
    });
  } else if (categorized.payloadType === 'crypto') {
    findings.push({
      id: 'qr_crypto_address',
      title: 'Cryptocurrency Wallet Address',
      description: 'Contains a cryptocurrency payment URI or wallet address. Verify every character with the intended recipient before transferring funds.',
      severity: 'low',
      source: 'deterministic',
      evidence: categorized.rawContent,
    });
  } else if (categorized.payloadType === 'vcard') {
    findings.push({
      id: 'qr_vcard_contact',
      title: 'Contact Card (vCard) Payload',
      description: 'Contains contact details for address book import.',
      severity: 'info',
      source: 'deterministic',
      evidence: categorized.formattedSummary,
    });
  } else {
    findings.push({
      id: 'qr_static_text',
      title: 'Static Plain Text Payload',
      description: 'Contains plain text without a web URL or network configuration trigger.',
      severity: 'info',
      source: 'deterministic',
      evidence: categorized.formattedSummary,
    });
  }

  const assessed = assessRisk({
    findings,
    externalVerification: {
      provider: 'None',
      status: 'not-applicable',
      summary: 'Non-URL QR payload inspected locally.',
    },
  });

  return {
    toolId: 'qr-scanner',
    toolName: 'QR Code Safety Checker',
    inputType: 'qr',
    inputSummary: categorized.formattedSummary,
    overallStatus: assessed.overallStatus,
    riskLevel: assessed.riskLevel,
    riskScore: assessed.riskScore,
    confidence: 90,
    findings,
    recommendedActions: [
      'Payload decoded locally without triggering external navigation.',
      'Confirm the physical source of any QR code before trusting its contents.',
    ],
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    externalVerificationStatus: 'Not applicable (non-URL payload)',
    timestamp: new Date().toISOString(),
    rawDetails: {
      rawContent: decodedContent,
      payloadType: categorized.payloadType,
      scoreBreakdown: assessed.scoreBreakdown,
    },
  };
}
