import type { SecurityAuditResult, SecurityFinding, RiskLevel } from './types';

// Known executable file extensions
const DANGEROUS_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'com', 'msi', 'vbs', 'vbe', 'js', 'jse',
  'wsf', 'wsh', 'ps1', 'scr', 'pif', 'hta', 'cpl', 'jar', 'apk'
]);

/**
 * Calculates SHA-256 hash from ArrayBuffer
 */
export async function calculateArrayBufferSHA256(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Reads magic bytes from ArrayBuffer to detect true file format
 */
function detectMagicBytes(bytes: Uint8Array): { format: string; isExecutable: boolean } {
  if (bytes.length < 4) {
    return { format: 'unknown', isExecutable: false };
  }

  // PDF: %PDF- (0x25, 0x50, 0x44, 0x46, 0x2D)
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { format: 'pdf', isExecutable: false };
  }

  // Windows Executable (PE): MZ (0x4D, 0x5A)
  if (bytes[0] === 0x4d && bytes[1] === 0x5a) {
    return { format: 'pe_executable', isExecutable: true };
  }

  // Linux ELF: 0x7F, 'E', 'L', 'F'
  if (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    return { format: 'elf_executable', isExecutable: true };
  }

  // ZIP / Office Open XML (DOCX, XLSX, PPTX): PK\x03\x04
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return { format: 'zip_container', isExecutable: false };
  }

  // PNG: 0x89, 'P', 'N', 'G'
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { format: 'png', isExecutable: false };
  }

  // JPEG: 0xFF, 0xD8, 0xFF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { format: 'jpeg', isExecutable: false };
  }

  return { format: 'binary_or_text', isExecutable: false };
}

/**
 * Checks for double extension trick: e.g. report.pdf.exe or invoice.exe.pdf
 */
function checkDoubleExtension(filename: string): { isSuspicious: boolean; disguisedAs?: string; actualExt?: string } {
  const parts = filename.toLowerCase().split('.').filter(Boolean);
  if (parts.length < 3) {
    return { isSuspicious: false };
  }

  const lastExt = parts[parts.length - 1];
  const secondLastExt = parts[parts.length - 2];

  // Case 1: invoice.pdf.exe (executable hiding behind benign document extension)
  if (DANGEROUS_EXTENSIONS.has(lastExt)) {
    return {
      isSuspicious: true,
      disguisedAs: secondLastExt,
      actualExt: lastExt
    };
  }

  // Case 2: invoice.exe.pdf (sometimes used with RTLO or spaces)
  if (DANGEROUS_EXTENSIONS.has(secondLastExt)) {
    return {
      isSuspicious: true,
      disguisedAs: lastExt,
      actualExt: secondLastExt
    };
  }

  return { isSuspicious: false };
}

/**
 * Inspects PDF structural objects for active content tokens
 */
function inspectPdfStructure(buffer: ArrayBuffer): {
  isValidPdf: boolean;
  pdfVersion?: string;
  hasJavaScript: boolean;
  hasLaunchActions: boolean;
  hasEmbeddedFiles: boolean;
  hasAutomaticActions: boolean;
  isEncrypted: boolean;
  rawFindings: string[];
} {
  const bytes = new Uint8Array(buffer);
  
  // Inspect header (first 1024 bytes)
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
      rawFindings: ['Missing standard %PDF- header signature']
    };
  }

  const pdfVersion = versionMatch[1];
  const rawFindings: string[] = [`Valid PDF format (Version ${pdfVersion})`];

  // Inspect stream text safely up to 4 MB to detect structural tokens
  const maxInspectBytes = Math.min(bytes.length, 4 * 1024 * 1024);
  const inspectSlice = bytes.slice(0, maxInspectBytes);
  const pdfContentText = new TextDecoder('latin1').decode(inspectSlice);

  // Structural token detection
  const hasJavaScript = /\/JavaScript\b|\/JS\b/i.test(pdfContentText);
  const hasLaunchActions = /\/Launch\b/i.test(pdfContentText);
  const hasEmbeddedFiles = /\/EmbeddedFiles\b|\/Filespec\b/i.test(pdfContentText);
  const hasAutomaticActions = /\/OpenAction\b|\/AA\b/i.test(pdfContentText);
  const isEncrypted = /\/Encrypt\b/i.test(pdfContentText);

  if (hasJavaScript) rawFindings.push('Embedded JavaScript / script action object found (/JS)');
  if (hasLaunchActions) rawFindings.push('External application launch action object found (/Launch)');
  if (hasEmbeddedFiles) rawFindings.push('Embedded file attachment stream found (/EmbeddedFiles)');
  if (hasAutomaticActions) rawFindings.push('Automatic execution action on document open found (/OpenAction)');
  if (isEncrypted) rawFindings.push('PDF encryption dictionary detected (/Encrypt)');

  return {
    isValidPdf: true,
    pdfVersion,
    hasJavaScript,
    hasLaunchActions,
    hasEmbeddedFiles,
    hasAutomaticActions,
    isEncrypted,
    rawFindings
  };
}

/**
 * Comprehensive File and PDF Safety Analyzer
 */
export async function analyzeFileSafety(file: File): Promise<SecurityAuditResult> {
  const findings: SecurityFinding[] = [];
  const limitations: string[] = [
    'Static file header and format heuristics performed locally in browser memory.',
    'No file contents are executed or sent to external servers.',
    'Analysis does not replace a signature-based endpoint antivirus scan.'
  ];

  // 1. File size check (100 MB max)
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
          title: 'File Size Exceeds In-Browser Limit',
          description: `The file is ${(file.size / (1024 * 1024)).toFixed(1)} MB, which exceeds the in-browser sandbox safety limit of 100 MB.`,
          severity: 'info',
          source: 'deterministic'
        }
      ],
      recommendedActions: ['Upload a file under 100 MB for local sandbox inspection.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      timestamp: new Date().toISOString(),
      errorReason: 'File size exceeds 100 MB limit'
    };
  }

  // Read array buffer
  let arrayBuffer: ArrayBuffer;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch (err: any) {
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
          description: `Could not read file from local disk: ${err.message || 'Unknown read error'}.`,
          severity: 'medium',
          source: 'deterministic'
        }
      ],
      recommendedActions: ['Ensure you have permission to read the file and try again.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      timestamp: new Date().toISOString(),
      errorReason: 'Unable to read file bytes'
    };
  }

  // 2. Calculate cryptographic SHA-256 hash
  const sha256Hash = await calculateArrayBufferSHA256(arrayBuffer);

  // Extract file extension
  const nameParts = file.name.split('.');
  const declaredExt = nameParts.length > 1 ? nameParts[nameParts.length - 1].toLowerCase() : '';
  const bytes = new Uint8Array(arrayBuffer);

  // 3. Inspect Magic Bytes
  const magic = detectMagicBytes(bytes);

  // 4. Check for Disguised Executable Files (e.g. document.pdf with MZ executable header!)
  if (magic.isExecutable && declaredExt !== 'exe' && declaredExt !== 'msi' && declaredExt !== 'bin') {
    findings.push({
      id: 'mime_executable_disguised',
      title: 'Disguised Executable Binary Payload',
      description: `The file is named "${file.name}" with a declared ".${declaredExt}" extension, but its internal binary signature matches a native ${magic.format === 'pe_executable' ? 'Windows PE' : 'Linux ELF'} executable. This is an active masquerading technique used in malware delivery.`,
      severity: 'critical',
      source: 'deterministic',
      evidence: `Declared: .${declaredExt} vs Magic Header: ${magic.format}`
    });
  }

  // 5. Double Extension Check
  const doubleExtCheck = checkDoubleExtension(file.name);
  if (doubleExtCheck.isSuspicious) {
    findings.push({
      id: 'ext_double_disguised',
      title: 'Suspicious Double Extension Pattern',
      description: `The file name "${file.name}" contains an executable extension (".${doubleExtCheck.actualExt}") disguised alongside a document format (".${doubleExtCheck.disguisedAs}"). Operating systems may hide the real extension, leading users to execute scripts accidentally.`,
      severity: 'high',
      source: 'deterministic',
      evidence: file.name
    });
  }

  // 6. Direct Executable Extension Check
  if (DANGEROUS_EXTENSIONS.has(declaredExt)) {
    findings.push({
      id: 'ext_direct_executable',
      title: 'Executable Script / Binary File Type',
      description: `The file has a direct executable or installer extension (".${declaredExt}"). Running this file will execute code with local system permissions.`,
      severity: 'medium',
      source: 'deterministic',
      evidence: `Extension: .${declaredExt}`
    });
  }

  // 7. In-Depth PDF Structural Inspection
  let isPdfAnalysis = declaredExt === 'pdf' || magic.format === 'pdf';
  if (isPdfAnalysis) {
    const pdfDetails = inspectPdfStructure(arrayBuffer);

    if (!pdfDetails.isValidPdf) {
      findings.push({
        id: 'pdf_malformed_header',
        title: 'Corrupted or Non-Standard PDF Header',
        description: 'The file claims to be a PDF, but lacks standard PDF format markers (%PDF-). It may be corrupted, truncated, or improperly formatted.',
        severity: 'medium',
        source: 'deterministic',
        evidence: 'Missing %PDF- header'
      });
    } else {
      findings.push({
        id: 'pdf_format_verified',
        title: `Valid PDF Structure (Version ${pdfDetails.pdfVersion})`,
        description: `Verified standard PDF document format version ${pdfDetails.pdfVersion}.`,
        severity: 'info',
        source: 'deterministic',
        evidence: `%PDF-${pdfDetails.pdfVersion}`
      });

      if (pdfDetails.isEncrypted) {
        findings.push({
          id: 'pdf_encrypted',
          title: 'Password Protected / Encrypted PDF',
          description: 'The PDF uses standard encryption or password protection. Internal objects cannot be inspected without the decryption key.',
          severity: 'info',
          source: 'deterministic',
          evidence: '/Encrypt dictionary present'
        });
      }

      if (pdfDetails.hasLaunchActions) {
        findings.push({
          id: 'pdf_launch_action',
          title: 'Suspicious External Launch Action (/Launch)',
          description: 'The PDF contains a /Launch action dictionary, which requests the PDF reader to execute an external operating system command or program upon opening.',
          severity: 'high',
          source: 'heuristic',
          evidence: '/Launch token detected in PDF stream'
        });
      }

      if (pdfDetails.hasAutomaticActions) {
        findings.push({
          id: 'pdf_automatic_action',
          title: 'Automatic Open Action (/OpenAction /AA)',
          description: 'The document includes instructions to execute actions immediately upon being opened. While sometimes used in interactive forms, automatic actions can trigger scripts before user confirmation.',
          severity: 'low',
          source: 'heuristic',
          evidence: '/OpenAction or /AA token detected'
        });
      }

      if (pdfDetails.hasJavaScript) {
        findings.push({
          id: 'pdf_javascript_present',
          title: 'Embedded PDF JavaScript (/JS)',
          description: 'The PDF contains embedded JavaScript. Many official tax and government forms use JavaScript for calculation, but active scripts represent an attack surface in unpatched readers.',
          severity: 'low',
          source: 'heuristic',
          evidence: '/JavaScript or /JS token detected'
        });
      }

      if (pdfDetails.hasEmbeddedFiles) {
        findings.push({
          id: 'pdf_embedded_files',
          title: 'Embedded File Attachment (/EmbeddedFiles)',
          description: 'The PDF contains embedded file attachments. Inspect any extracted attachments with security tools before launching them.',
          severity: 'low',
          source: 'heuristic',
          evidence: '/EmbeddedFiles token detected'
        });
      }
    }
  }

  // 8. Calculate Risk Score & Explicit Status
  let calculatedScore = 0;
  for (const f of findings) {
    switch (f.severity) {
      case 'critical':
        calculatedScore += 70;
        break;
      case 'high':
        calculatedScore += 35;
        break;
      case 'medium':
        calculatedScore += 15;
        break;
      case 'low':
        calculatedScore += 5;
        break;
      case 'info':
        calculatedScore += 0;
        break;
    }
  }

  const riskScore = Math.min(100, calculatedScore);

  let riskLevel: RiskLevel = 'No obvious risk detected';
  let overallStatus: SecurityAuditResult['overallStatus'] = 'clean';

  if (findings.some(f => f.severity === 'critical')) {
    riskLevel = 'High risk';
    overallStatus = 'malicious';
  } else if (riskScore >= 35) {
    riskLevel = 'High risk';
    overallStatus = 'suspicious';
  } else if (riskScore >= 15) {
    riskLevel = 'Suspicious';
    overallStatus = 'suspicious';
  } else if (riskScore > 0) {
    riskLevel = 'Low risk';
    overallStatus = 'clean';
  }

  // Handle encrypted / corrupted PDF as Inconclusive
  if (isPdfAnalysis && findings.some(f => f.id === 'pdf_encrypted')) {
    if (riskLevel === 'No obvious risk detected') {
      riskLevel = 'Inconclusive';
      overallStatus = 'inconclusive';
    }
  }

  // Formulate Actionable Recommendations
  const recommendedActions: string[] = [];
  if (riskLevel === 'High risk') {
    recommendedActions.push('Do NOT open or execute this file on your workstation.');
    recommendedActions.push('Delete this file from your downloads folder immediately.');
    recommendedActions.push('If this was received via email, report the message as malicious to your security team.');
  } else if (riskLevel === 'Suspicious') {
    recommendedActions.push('Review the file source and confirm why it contains active or unusual components.');
    recommendedActions.push('If opening this PDF, open it in an isolated browser sandbox rather than a desktop application with full OS permissions.');
  } else if (riskLevel === 'Inconclusive') {
    recommendedActions.push('The file is encrypted or password-protected. Static analysis cannot verify internal contents without unlocking.');
  } else {
    recommendedActions.push('No malicious indicators or disguised binaries detected.');
    recommendedActions.push('File characteristics match standard declared formats.');
  }

  return {
    toolId: 'file-analyzer',
    toolName: 'File Safety Analyzer',
    inputType: 'file',
    inputSummary: `${file.name} (${(file.size / 1024).toFixed(1)} KB)`,
    overallStatus,
    riskLevel,
    riskScore,
    confidence: isPdfAnalysis ? 90 : 85,
    findings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    timestamp: new Date().toISOString(),
    rawDetails: {
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'application/octet-stream',
      declaredExtension: declaredExt,
      detectedFormat: magic.format,
      sha256Hash
    }
  };
}
