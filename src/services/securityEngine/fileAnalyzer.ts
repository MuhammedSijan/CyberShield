import type { SecurityAuditResult, SecurityFinding } from './types';
import { assessRisk } from './riskEngine';

const DANGEROUS_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'com', 'msi', 'vbs', 'vbe', 'js', 'jse',
  'wsf', 'wsh', 'ps1', 'scr', 'pif', 'hta', 'cpl', 'jar', 'apk', 'dll', 'sh',
]);

const KNOWN_SAFE_FORMATS = new Set(['pdf', 'png', 'jpeg', 'gif', 'webp', 'zip_container']);

const EXPECTED_MAGIC_BY_EXTENSION: Record<string, string[]> = {
  pdf: ['pdf'],
  png: ['png'],
  jpg: ['jpeg'],
  jpeg: ['jpeg'],
  gif: ['gif'],
  zip: ['zip_container'],
  docx: ['zip_container'],
  xlsx: ['zip_container'],
  pptx: ['zip_container'],
  exe: ['pe_executable'],
  dll: ['pe_executable'],
  msi: ['pe_executable', 'ole_compound'],
};

const EXPECTED_MIME_PREFIX_BY_MAGIC: Record<string, string[]> = {
  pdf: ['application/pdf'],
  png: ['image/png'],
  jpeg: ['image/jpeg'],
  gif: ['image/gif'],
  zip_container: [
    'application/zip',
    'application/x-zip-compressed',
    'application/vnd.openxmlformats-officedocument',
    'application/java-archive',
  ],
};

export async function calculateArrayBufferSHA256(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

function detectMagicBytes(bytes: Uint8Array): { format: string; isExecutable: boolean; recognized: boolean } {
  if (bytes.length < 4) {
    return { format: 'unknown', isExecutable: false, recognized: false };
  }

  // PDF: %PDF-
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { format: 'pdf', isExecutable: false, recognized: true };
  }

  // Windows PE: MZ
  if (bytes[0] === 0x4d && bytes[1] === 0x5a) {
    return { format: 'pe_executable', isExecutable: true, recognized: true };
  }

  // Linux ELF: \x7FELF
  if (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    return { format: 'elf_executable', isExecutable: true, recognized: true };
  }

  // Mach-O executables
  if (
    (bytes[0] === 0xfe && bytes[1] === 0xed && bytes[2] === 0xfa && (bytes[3] === 0xce || bytes[3] === 0xcf)) ||
    (bytes[0] === 0xcf && bytes[1] === 0xfa && bytes[2] === 0xed && bytes[3] === 0xfe)
  ) {
    return { format: 'macho_executable', isExecutable: true, recognized: true };
  }

  // ZIP / OOXML / JAR / APK: PK\x03\x04
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return { format: 'zip_container', isExecutable: false, recognized: true };
  }

  // OLE2 Compound Binary (doc/xls/msi)
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    return { format: 'ole_compound', isExecutable: false, recognized: true };
  }

  // PNG
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { format: 'png', isExecutable: false, recognized: true };
  }

  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { format: 'jpeg', isExecutable: false, recognized: true };
  }

  // GIF
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return { format: 'gif', isExecutable: false, recognized: true };
  }

  // Shebang script (#!)
  if (bytes[0] === 0x23 && bytes[1] === 0x21) {
    return { format: 'shell_script', isExecutable: true, recognized: true };
  }

  return { format: 'unrecognized_binary_or_text', isExecutable: false, recognized: false };
}

function checkDoubleExtension(filename: string): { isSuspicious: boolean; disguisedAs?: string; actualExt?: string } {
  const parts = filename.toLowerCase().split('.').filter(Boolean);
  if (parts.length < 3) {
    return { isSuspicious: false };
  }

  const lastExt = parts[parts.length - 1];
  const secondLastExt = parts[parts.length - 2];

  if (DANGEROUS_EXTENSIONS.has(lastExt)) {
    return { isSuspicious: true, disguisedAs: secondLastExt, actualExt: lastExt };
  }

  if (DANGEROUS_EXTENSIONS.has(secondLastExt)) {
    return { isSuspicious: true, disguisedAs: lastExt, actualExt: secondLastExt };
  }

  return { isSuspicious: false };
}

function inspectPdfStructure(buffer: ArrayBuffer): {
  isValidPdf: boolean;
  pdfVersion?: string;
  hasJavaScript: boolean;
  hasLaunchActions: boolean;
  hasEmbeddedFiles: boolean;
  hasAutomaticActions: boolean;
  isEncrypted: boolean;
} {
  const bytes = new Uint8Array(buffer);
  const headerSlice = bytes.slice(0, Math.min(bytes.length, 1024));
  const headerText = new TextDecoder('latin1').decode(headerSlice);

  const versionMatch = headerText.match(/%PDF-([0-9.]+)/);
  if (!versionMatch) {
    return {
      isValidPdf: false,
      hasJavaScript: false,
      hasLaunchActions: false,
      hasEmbeddedFiles: false,
      hasAutomaticActions: false,
      isEncrypted: false,
    };
  }

  const maxInspectBytes = Math.min(bytes.length, 4 * 1024 * 1024);
  const pdfContentText = new TextDecoder('latin1').decode(bytes.slice(0, maxInspectBytes));

  return {
    isValidPdf: true,
    pdfVersion: versionMatch[1],
    hasJavaScript: /\/JavaScript\b|\/JS\b/i.test(pdfContentText),
    hasLaunchActions: /\/Launch\b/i.test(pdfContentText),
    hasEmbeddedFiles: /\/EmbeddedFiles\b|\/Filespec\b/i.test(pdfContentText),
    hasAutomaticActions: /\/OpenAction\b|\/AA\b/i.test(pdfContentText),
    isEncrypted: /\/Encrypt\b/i.test(pdfContentText),
  };
}

/**
 * Local File & PDF Safety Analyzer.
 * Computes SHA-256 hash via Web Crypto API without uploading raw file contents.
 */
export async function analyzeFileSafety(file: File): Promise<SecurityAuditResult> {
  const findings: SecurityFinding[] = [];
  const limitations: string[] = [
    'Static header, magic-byte, extension, and PDF structural token checks run locally in browser memory.',
    'Raw file contents are NEVER uploaded to external servers.',
    'Local inspection is not a full endpoint antivirus or dynamic malware sandbox; an unrecognized or clean hash does not guarantee a file is safe.',
  ];

  const maxSizeBytes = 100 * 1024 * 1024;
  if (file.size > maxSizeBytes) {
    return {
      toolId: 'file-analyzer',
      toolName: 'File Safety Analyzer',
      inputType: 'file',
      inputSummary: `${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB)`,
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      riskScore: 0,
      confidence: 100,
      findings: [
        {
          id: 'file_too_large',
          title: 'File Size Exceeds Browser Limit',
          description: `The file is ${(file.size / (1024 * 1024)).toFixed(1)} MB, exceeding the 100 MB in-browser limit.`,
          severity: 'info',
          source: 'deterministic',
        },
      ],
      recommendedActions: ['Select a file under 100 MB for local inspection.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Not performed (file exceeds size limit)',
      timestamp: new Date().toISOString(),
      errorReason: 'File size exceeds 100 MB limit',
    };
  }

  let arrayBuffer: ArrayBuffer;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown read error';
    return {
      toolId: 'file-analyzer',
      toolName: 'File Safety Analyzer',
      inputType: 'file',
      inputSummary: file.name,
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      riskScore: 0,
      confidence: 100,
      findings: [
        {
          id: 'file_read_error',
          title: 'File Read Failed',
          description: `Could not read file bytes locally: ${message}.`,
          severity: 'medium',
          source: 'deterministic',
        },
      ],
      recommendedActions: ['Ensure the file is accessible and try again.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Not performed (read error)',
      timestamp: new Date().toISOString(),
      errorReason: 'Unable to read file bytes',
    };
  }

  const sha256Hash = await calculateArrayBufferSHA256(arrayBuffer);
  const nameParts = file.name.split('.');
  const declaredExt = nameParts.length > 1 ? nameParts[nameParts.length - 1].toLowerCase() : '';
  const declaredMime = (file.type || '').toLowerCase();
  const bytes = new Uint8Array(arrayBuffer);
  const magic = detectMagicBytes(bytes);

  // 1. Disguised executable check
  if (magic.isExecutable && !['exe', 'msi', 'bin', 'dll', 'sh', 'elf'].includes(declaredExt)) {
    findings.push({
      id: 'mime_executable_disguised',
      title: 'Disguised Executable Binary Payload',
      description: `The file "${file.name}" declares ".${declaredExt || 'none'}", but its magic bytes match an executable signature (${magic.format}).`,
      severity: 'critical',
      source: 'deterministic',
      evidence: `Declared: .${declaredExt || 'none'} vs Magic Header: ${magic.format}`,
    });
  }

  // 2. General Extension / MIME vs Magic-byte mismatch check
  const expectedMagics = declaredExt ? EXPECTED_MAGIC_BY_EXTENSION[declaredExt] : undefined;
  if (expectedMagics && magic.recognized && !magic.isExecutable && !expectedMagics.includes(magic.format)) {
    findings.push({
      id: 'file_extension_magic_mismatch',
      title: 'File Extension & Signature Mismatch',
      description: `The extension ".${declaredExt}" does not match the detected binary header (${magic.format}).`,
      severity: 'medium',
      source: 'deterministic',
      evidence: `Extension .${declaredExt} vs Header ${magic.format}`,
    });
  }

  const expectedMimes = EXPECTED_MIME_PREFIX_BY_MAGIC[magic.format];
  if (declaredMime && expectedMimes && !expectedMimes.some((prefix) => declaredMime.startsWith(prefix))) {
    findings.push({
      id: 'file_mime_mismatch',
      title: 'MIME Type Mismatch',
      description: `Browser-reported MIME type ("${declaredMime}") conflicts with detected internal format ("${magic.format}").`,
      severity: 'medium',
      source: 'deterministic',
      evidence: `MIME: ${declaredMime} vs Magic: ${magic.format}`,
    });
  }

  // 3. Double extension check
  const doubleExtCheck = checkDoubleExtension(file.name);
  if (doubleExtCheck.isSuspicious) {
    findings.push({
      id: 'ext_double_disguised',
      title: 'Suspicious Double Extension Pattern',
      description: `The filename "${file.name}" combines a benign extension (".${doubleExtCheck.disguisedAs}") with an executable extension (".${doubleExtCheck.actualExt}").`,
      severity: 'high',
      source: 'deterministic',
      evidence: file.name,
    });
  }

  // 4. Direct executable extension check
  if (DANGEROUS_EXTENSIONS.has(declaredExt)) {
    findings.push({
      id: 'ext_direct_executable',
      title: 'Executable Script / Binary File Type',
      description: `Files with ".${declaredExt}" extension can execute code or system commands directly on your device.`,
      severity: 'medium',
      source: 'deterministic',
      evidence: `Extension: .${declaredExt}`,
    });
  }

  // 5. PDF structural inspection
  const isPdfAnalysis = declaredExt === 'pdf' || magic.format === 'pdf';
  let isEncryptedPdf = false;

  if (isPdfAnalysis) {
    const pdfDetails = inspectPdfStructure(arrayBuffer);
    if (!pdfDetails.isValidPdf) {
      findings.push({
        id: 'pdf_malformed_header',
        title: 'Corrupted or Non-Standard PDF Header',
        description: 'The file claims to be a PDF but lacks a valid %PDF- header marker.',
        severity: 'medium',
        source: 'deterministic',
        evidence: 'Missing %PDF- header',
      });
    } else {
      findings.push({
        id: 'pdf_format_verified',
        title: `Valid PDF Structure (Version ${pdfDetails.pdfVersion})`,
        description: `Verified standard PDF document header version ${pdfDetails.pdfVersion}.`,
        severity: 'info',
        source: 'deterministic',
        evidence: `%PDF-${pdfDetails.pdfVersion}`,
      });

      if (pdfDetails.isEncrypted) {
        isEncryptedPdf = true;
        findings.push({
          id: 'pdf_encrypted',
          title: 'Password-Protected / Encrypted PDF',
          description: 'The PDF contains an encryption dictionary (/Encrypt). Internal objects cannot be inspected without decryption.',
          severity: 'info',
          source: 'deterministic',
          evidence: '/Encrypt dictionary present',
        });
      }

      if (pdfDetails.hasLaunchActions) {
        findings.push({
          id: 'pdf_launch_action',
          title: 'Suspicious External Launch Action (/Launch)',
          description: 'Contains a /Launch dictionary capable of requesting execution of external OS commands or applications.',
          severity: 'high',
          source: 'heuristic',
          evidence: '/Launch token detected',
        });
      }

      if (pdfDetails.hasAutomaticActions) {
        findings.push({
          id: 'pdf_automatic_action',
          title: 'Automatic Open Action (/OpenAction /AA)',
          description: 'Specifies automatic triggers when the document opens.',
          severity: 'low',
          source: 'heuristic',
          evidence: '/OpenAction or /AA token detected',
        });
      }

      if (pdfDetails.hasJavaScript) {
        findings.push({
          id: 'pdf_javascript_present',
          title: 'Embedded PDF JavaScript (/JS)',
          description: 'Contains embedded JavaScript objects. Although used in interactive forms, embedded scripts expand attack surface in vulnerable readers.',
          severity: 'low',
          source: 'heuristic',
          evidence: '/JavaScript or /JS token detected',
        });
      }

      if (pdfDetails.hasEmbeddedFiles) {
        findings.push({
          id: 'pdf_embedded_files',
          title: 'Embedded File Attachment (/EmbeddedFiles)',
          description: 'Contains embedded file attachments inside the PDF container.',
          severity: 'low',
          source: 'heuristic',
          evidence: '/EmbeddedFiles token detected',
        });
      }
    }
  }

  // 6. Unsupported / Unrecognized file type handling (never claim unknown binary is safe!)
  const isUnsupportedOrUnrecognized =
    !isPdfAnalysis && !magic.recognized && !['txt', 'csv', 'json', 'md', 'log'].includes(declaredExt);

  if (isUnsupportedOrUnrecognized) {
    findings.push({
      id: 'file_unrecognized_format',
      title: 'Unrecognized / Unsupported Binary Format',
      description: `No known magic signature matched for ".${declaredExt || 'unknown'}". Structural inspection is incomplete for this file type.`,
      severity: 'info',
      source: 'deterministic',
      evidence: `SHA-256 computed; magic signature unrecognized`,
    });
    limitations.push('File format does not have a deep structural parser in the browser; rely on SHA-256 VirusTotal reputation and local AV.');
  }

  const isInconclusive = isEncryptedPdf || (isUnsupportedOrUnrecognized && findings.every((f) => f.severity === 'info'));

  const assessed = assessRisk({
    findings,
    isInconclusive,
    externalVerification: {
      provider: 'VirusTotal',
      status: 'not-applicable',
      summary: 'Local hash & structural inspection completed (VirusTotal hash lookup pending).',
    },
  });

  const recommendedActions: string[] = [];
  if (assessed.riskLevel === 'High risk' || assessed.riskLevel === 'Confirmed malicious') {
    recommendedActions.push('Do NOT open or execute this file on your device.');
    recommendedActions.push('Delete the file and verify the sender through an independent channel.');
  } else if (assessed.riskLevel === 'Suspicious') {
    recommendedActions.push('Scan this file with updated endpoint antivirus before opening.');
    recommendedActions.push('If it is a PDF, open it in a sandboxed browser viewer rather than a privileged desktop reader.');
  } else if (assessed.riskLevel === 'Inconclusive') {
    recommendedActions.push('Because this file is encrypted or an unsupported binary format, local inspection cannot verify its safety.');
    recommendedActions.push('Check the SHA-256 reputation result and scan locally with endpoint antivirus before opening.');
  } else {
    recommendedActions.push('No obvious local structural anomalies detected.');
    recommendedActions.push('Only open files from trusted sources; unknown files must still be treated with caution.');
  }

  return {
    toolId: 'file-analyzer',
    toolName: 'File Safety Analyzer',
    inputType: 'file',
    inputSummary: `${file.name} (${(file.size / 1024).toFixed(1)} KB)`,
    overallStatus: assessed.overallStatus,
    riskLevel: assessed.riskLevel,
    riskScore: assessed.riskScore,
    confidence: KNOWN_SAFE_FORMATS.has(magic.format) && !isInconclusive ? 88 : 75,
    findings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    externalVerificationStatus: 'Local analysis completed; VirusTotal SHA-256 lookup not yet run.',
    timestamp: new Date().toISOString(),
    rawDetails: {
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'application/octet-stream',
      declaredExtension: declaredExt,
      detectedFormat: magic.format,
      sha256Hash,
      scoreBreakdown: assessed.scoreBreakdown,
    },
  };
}
