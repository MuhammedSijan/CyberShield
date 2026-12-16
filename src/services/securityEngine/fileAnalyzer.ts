import { unzipSync, type UnzipFileInfo } from 'fflate';
import type { SecurityAuditResult, SecurityFinding } from './types';
import { assessRisk } from './riskEngine';

export const FILE_RULES_VERSION = '2.1.0';
export const MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 MB safety ceiling in browser RAM

const MAX_ARCHIVE_ENTRIES = 250;
const MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024;
const MAX_COMPRESSION_RATIO = 100;
const MAX_TEXT_EXTRACT_BYTES = 2 * 1024 * 1024;

const EXECUTABLE_EXTENSIONS = new Set([
  'exe', 'dll', 'scr', 'bat', 'cmd', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh',
  'ps1', 'psm1', 'msi', 'msp', 'com', 'pif', 'hta', 'cpl', 'jar', 'apk', 'lnk', 'iso', 'img',
]);

const MACRO_OFFICE_EXTENSIONS = new Set(['docm', 'xlsm', 'pptm', 'dotm', 'xltm', 'potm']);
const OOXML_CONTAINER_EXTENSIONS = new Set([
  'docx', 'xlsx', 'pptx', 'docm', 'xlsm', 'pptm', 'odt', 'ods', 'odp', 'zip', 'jar', 'apk',
]);
const NESTED_ARCHIVE_EXTENSIONS = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'tgz']);
const SCRIPT_SCAN_EXTENSIONS = new Set([
  'ps1', 'psm1', 'bat', 'cmd', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'hta', 'svg', 'html', 'htm',
]);

const BIDI_CONTROL_REGEX = /[\u202A-\u202E\u2066-\u2069]/g;

interface MagicMatch {
  format: string;
  mimePrefix: string[];
  isExecutable?: boolean;
  isArchive?: boolean;
  isPdf?: boolean;
}

function bytesMatch(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  if (bytes.length < offset + sig.length) return false;
  return sig.every((b, idx) => bytes[offset + idx] === b);
}

function inspectMagicBytes(bytes: Uint8Array): MagicMatch | null {
  if (bytesMatch(bytes, [0x4d, 0x5a])) {
    return { format: 'Windows PE / MZ Executable', mimePrefix: ['application/x-msdownload', 'application/x-dosexec'], isExecutable: true };
  }
  if (bytesMatch(bytes, [0x7f, 0x45, 0x4c, 0x46])) {
    return { format: 'Linux ELF Binary', mimePrefix: ['application/x-elf', 'application/x-executable'], isExecutable: true };
  }
  if (
    bytesMatch(bytes, [0xfe, 0xed, 0xfa, 0xce]) ||
    bytesMatch(bytes, [0xfe, 0xed, 0xfa, 0xcf]) ||
    bytesMatch(bytes, [0xcf, 0xfa, 0xed, 0xfe]) ||
    bytesMatch(bytes, [0xca, 0xfe, 0xba, 0xbe])
  ) {
    return { format: 'macOS Mach-O / Universal Binary', mimePrefix: ['application/x-mach-binary'], isExecutable: true };
  }
  if (bytesMatch(bytes, [0x25, 0x50, 0x44, 0x46])) {
    return { format: 'PDF Document (%PDF-)', mimePrefix: ['application/pdf'], isPdf: true };
  }
  if (bytesMatch(bytes, [0x50, 0x4b, 0x03, 0x04]) || bytesMatch(bytes, [0x50, 0x4b, 0x05, 0x06])) {
    return { format: 'ZIP / OOXML / JAR Archive Container', mimePrefix: ['application/zip', 'application/vnd.openxmlformats', 'application/java-archive', 'application/vnd.android'], isArchive: true };
  }
  if (bytesMatch(bytes, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) {
    return { format: '7-Zip Archive', mimePrefix: ['application/x-7z-compressed'], isArchive: true };
  }
  if (bytesMatch(bytes, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07])) {
    return { format: 'RAR Archive', mimePrefix: ['application/vnd.rar', 'application/x-rar'], isArchive: true };
  }
  if (bytesMatch(bytes, [0x1f, 0x8b, 0x08])) {
    return { format: 'GZIP Archive', mimePrefix: ['application/gzip', 'application/x-gzip'], isArchive: true };
  }
  if (bytesMatch(bytes, [0x89, 0x50, 0x4e, 0x47])) {
    return { format: 'PNG Image', mimePrefix: ['image/png'] };
  }
  if (bytesMatch(bytes, [0xff, 0xd8, 0xff])) {
    return { format: 'JPEG Image', mimePrefix: ['image/jpeg'] };
  }
  if (bytesMatch(bytes, [0x47, 0x49, 0x46, 0x38])) {
    return { format: 'GIF Image', mimePrefix: ['image/gif'] };
  }
  return null;
}

function hasEncryptedLocalZipHeader(bytes: Uint8Array): boolean {
  // Scan local file header signatures PK\x03\x04 (0x50 0x4B 0x03 0x04) for general-purpose bit 0 (encrypted)
  const limit = Math.min(bytes.length - 10, 262_144);
  for (let i = 0; i <= limit; i++) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x03 && bytes[i + 3] === 0x04) {
      const flags = bytes[i + 6] | (bytes[i + 7] << 8);
      if ((flags & 0x0001) !== 0) {
        return true;
      }
    }
  }
  return false;
}

export async function calculateArrayBufferSHA256(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return 'sha256-unavailable-in-environment';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function analyzeFileSafety(file: File): Promise<SecurityAuditResult> {
  const findings: SecurityFinding[] = [];
  const limitations: string[] = [
    'Local static binary header, archive structure, script indicator, and PDF syntax inspection runs inside browser memory.',
    'Static browser inspection cannot perform full dynamic sandbox detonation or replace dedicated endpoint antivirus scanning.',
  ];
  const recommendedActions: string[] = [];
  const completedChecks = ['Web Crypto SHA-256 hashing', 'Magic-byte signature verification', 'Extension & MIME validation'];

  const lowerName = file.name.toLowerCase();
  const segments = lowerName.split('.');
  const primaryExtension = segments.length > 1 ? segments[segments.length - 1] : '';
  const priorExtension = segments.length > 2 ? segments[segments.length - 2] : '';

  if (file.size <= 0) {
    return {
      toolId: 'file-analyzer',
      toolName: 'File Safety Analyzer',
      inputType: 'file',
      assessmentKind: 'threat',
      inputSummary: `${file.name} (0 B)`,
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      displayClassification: 'Analysis failed',
      riskScore: 0,
      confidence: 0,
      ruleEngineVersion: FILE_RULES_VERSION,
      checkCoverage: { completed: [], unavailable: [], notApplicable: ['VirusTotal SHA-256 hash lookup'] },
      findings: [
        {
          id: 'file_empty',
          ruleId: 'file.validation.empty',
          ruleVersion: FILE_RULES_VERSION,
          category: 'file',
          title: 'Empty File Selected',
          description: 'Selected file contains 0 bytes and cannot be inspected.',
          severity: 'info',
          source: 'deterministic',
        },
      ],
      recommendedActions: ['Select a non-empty file to inspect.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Not performed (empty file)',
      timestamp: new Date().toISOString(),
      errorReason: 'Empty file (0 bytes)',
      rawDetails: {
        fileName: file.name,
        fileSize: 0,
        formattedSize: '0 B',
        extension: primaryExtension,
        mimeType: file.type || 'application/octet-stream',
        sha256: null,
        magicFormat: 'Empty file',
      },
    };
  }

  if (file.size > MAX_FILE_BYTES) {
    return {
      toolId: 'file-analyzer',
      toolName: 'File Safety Analyzer',
      inputType: 'file',
      assessmentKind: 'threat',
      inputSummary: `${file.name} (${formatFileSize(file.size)})`,
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      displayClassification: 'File Too Large (> 100 MB)',
      riskScore: 0,
      confidence: 0,
      ruleEngineVersion: FILE_RULES_VERSION,
      checkCoverage: {
        completed: ['Pre-read file size validation'],
        unavailable: [],
        notApplicable: ['Full browser memory buffer read'],
      },
      findings: [
        {
          id: 'file_exceeds_size_limit',
          ruleId: 'file.validation.max_size',
          ruleVersion: FILE_RULES_VERSION,
          category: 'file',
          title: 'File Exceeds 100 MB Browser Inspection Limit',
          description: `File size (${formatFileSize(file.size)}) exceeds CyberShield's 100 MB browser safety threshold to prevent memory exhaustion.`,
          severity: 'info',
          source: 'deterministic',
          evidence: `Size=${file.size} bytes (Limit=${MAX_FILE_BYTES} bytes)`,
          remediation: 'Compute SHA-256 locally using OS tools (e.g., sha256sum / Get-FileHash) or scan via native endpoint antivirus.',
        },
      ],
      recommendedActions: [
        'Use native endpoint antivirus or CLI checksum tools for files larger than 100 MB.',
      ],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Skipped (file exceeds 100 MB browser limit)',
      timestamp: new Date().toISOString(),
      errorReason: 'File exceeds 100 MB browser analysis limit',
      rawDetails: {
        fileName: file.name,
        fileSize: file.size,
        formattedSize: formatFileSize(file.size),
        extension: primaryExtension,
        mimeType: file.type || 'application/octet-stream',
        sha256: null,
        magicFormat: 'Skipped (exceeds 100 MB limit)',
      },
    };
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const sha256 = await calculateArrayBufferSHA256(buffer);

  // 1. Deceptive Unicode Bidi / RTLO spoofing in filename
  if (BIDI_CONTROL_REGEX.test(file.name)) {
    findings.push({
      id: 'file_unicode_rtlo',
      ruleId: 'file.name.unicode_bidi_rtlo',
      ruleVersion: FILE_RULES_VERSION,
      category: 'file',
      title: 'Deceptive Unicode RTLO / Bidi Filename Spoofing',
      description: 'Filename embeds bidirectional Unicode override control characters used to visually reverse characters and disguise an executable extension.',
      severity: 'high',
      source: 'deterministic',
      weight: 45,
      evidence: `Unicode control sequence detected in filename (${file.name.length} chars)`,
      remediation: 'Do not open files containing hidden bidirectional filename control codes.',
    });
  }

  // 2. Dangerous Double Extension detection (ignores normal multi-dot names like report.2026.pdf)
  const COMMON_DOC_EXTS = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'jpg', 'png', 'csv']);
  if (segments.length >= 3 && COMMON_DOC_EXTS.has(priorExtension) && EXECUTABLE_EXTENSIONS.has(primaryExtension)) {
    findings.push({
      id: 'file_double_extension',
      ruleId: 'file.name.double_extension',
      ruleVersion: FILE_RULES_VERSION,
      category: 'file',
      title: `Suspicious Double Extension (.${priorExtension}.${primaryExtension})`,
      description: `File impersonates a document extension (.${priorExtension}) while the actual executable extension is .${primaryExtension}.`,
      severity: 'high',
      source: 'deterministic',
      weight: 45,
      evidence: `${file.name}`,
      remediation: 'Treat disguised double-extension executables as untrusted; do not run them.',
    });
  } else if (EXECUTABLE_EXTENSIONS.has(primaryExtension)) {
    findings.push({
      id: 'file_executable_extension',
      ruleId: 'file.extension.executable',
      ruleVersion: FILE_RULES_VERSION,
      category: 'file',
      title: `Executable / Script File Type (.${primaryExtension})`,
      description: `Files ending in .${primaryExtension} can execute code or commands on a target system.`,
      severity: 'medium',
      source: 'deterministic',
      weight: 28,
      evidence: `Extension: .${primaryExtension}`,
      remediation: 'Only execute installers or scripts obtained from verified publishers.',
    });
  }

  // 3. Magic-Byte Inspection & Disguise Detection
  const magic = inspectMagicBytes(bytes);
  if (magic) {
    if (magic.isExecutable && !EXECUTABLE_EXTENSIONS.has(primaryExtension)) {
      findings.push({
        id: 'file_disguised_executable',
        ruleId: 'file.magic.disguised_executable',
        ruleVersion: FILE_RULES_VERSION,
        category: 'file',
        title: `Disguised Executable Header (${magic.format})`,
        description: `Binary header matches "${magic.format}", directly contradicting the declared ".${primaryExtension || 'unknown'}" extension.`,
        severity: 'critical',
        source: 'deterministic',
        weight: 60,
        evidence: `Magic header=${magic.format}, Declared ext=.${primaryExtension || 'none'}`,
        remediation: 'Do not open this file; binary content is an executable disguised as another format.',
      });
    } else if (magic.isPdf && primaryExtension === 'pdf') {
      findings.push({
        id: 'file_valid_pdf_header',
        ruleId: 'file.magic.valid_pdf',
        ruleVersion: FILE_RULES_VERSION,
        category: 'file',
        title: 'Valid PDF Structure Detected',
        description: 'File starts with standard `%PDF-` signature matching its `.pdf` extension.',
        severity: 'info',
        source: 'deterministic',
        weight: 0,
        evidence: `Header: %PDF-, Size: ${formatFileSize(file.size)}`,
      });
    } else if (
      file.type &&
      !magic.mimePrefix.some((prefix) => file.type.toLowerCase().startsWith(prefix)) &&
      file.type !== 'application/octet-stream'
    ) {
      findings.push({
        id: 'file_mime_mismatch',
        ruleId: 'file.magic.mime_mismatch',
        ruleVersion: FILE_RULES_VERSION,
        category: 'file',
        title: 'File Magic Signature / MIME Type Mismatch',
        description: `Declared MIME type (${file.type}) does not match detected magic header (${magic.format}).`,
        severity: 'medium',
        source: 'deterministic',
        weight: 24,
        evidence: `MIME=${file.type} vs Header=${magic.format}`,
        remediation: 'Confirm why the file content signature differs from its declared MIME metadata.',
      });
    }
  } else if (primaryExtension === 'pdf' || file.type === 'application/pdf') {
    findings.push({
      id: 'file_invalid_pdf_header',
      ruleId: 'file.magic.invalid_pdf_header',
      ruleVersion: FILE_RULES_VERSION,
      category: 'file',
      title: 'Missing PDF Magic Signature',
      description: 'File is named `.pdf` but does not begin with a valid `%PDF-` header.',
      severity: 'medium',
      source: 'deterministic',
      weight: 24,
      evidence: `Declared=${file.name}`,
      remediation: 'Do not open malformed `.pdf` files without verifying their true format.',
    });
  }

  // 4. PDF Structural Inspection
  if (magic?.isPdf || primaryExtension === 'pdf') {
    completedChecks.push('PDF active action & script scan');
    const sampleSize = Math.min(bytes.length, MAX_TEXT_EXTRACT_BYTES);
    const pdfText = new TextDecoder('latin1').decode(bytes.subarray(0, sampleSize));

    if (/\/Launch\b/i.test(pdfText)) {
      findings.push({
        id: 'file_pdf_launch_action',
        ruleId: 'file.pdf.launch_action',
        ruleVersion: FILE_RULES_VERSION,
        category: 'file',
        title: 'PDF /Launch Action Detected',
        description: 'PDF contains an embedded `/Launch` action capable of invoking external OS commands or executables.',
        severity: 'high',
        source: 'deterministic',
        weight: 45,
        evidence: '/Launch action keyword present in PDF object tree',
        remediation: 'Do not approve launch prompts when opening this PDF.',
      });
    }

    if (/\/(?:JavaScript|JS)\b/i.test(pdfText)) {
      findings.push({
        id: 'file_pdf_embedded_js',
        ruleId: 'file.pdf.embedded_javascript',
        ruleVersion: FILE_RULES_VERSION,
        category: 'file',
        title: 'Embedded PDF JavaScript Detected',
        description: 'Contains `/JavaScript` or `/JS` script objects. Legitimate interactive PDF forms may use JavaScript, though attackers can also abuse it.',
        severity: 'low',
        source: 'deterministic',
        weight: 14,
        evidence: '/JavaScript or /JS token in PDF structure',
        remediation: 'Disable PDF JavaScript in your reader if viewing untrusted documents.',
      });
    }

    if (/\/(?:OpenAction|AA)\b/i.test(pdfText)) {
      findings.push({
        id: 'file_pdf_open_action',
        ruleId: 'file.pdf.automatic_action',
        ruleVersion: FILE_RULES_VERSION,
        category: 'file',
        title: 'PDF Automatic OpenAction / Additional Action',
        description: 'Declares an automatic `/OpenAction` or `/AA` trigger executed when the document opens.',
        severity: 'low',
        source: 'deterministic',
        weight: 10,
        evidence: '/OpenAction or /AA object present',
      });
    }

    if (/\/EmbeddedFile\b/i.test(pdfText)) {
      findings.push({
        id: 'file_pdf_embedded_file',
        ruleId: 'file.pdf.embedded_file',
        ruleVersion: FILE_RULES_VERSION,
        category: 'file',
        title: 'PDF Embedded Attachment Stream',
        description: 'Contains an embedded secondary file stream inside the PDF wrapper.',
        severity: 'medium',
        source: 'deterministic',
        weight: 22,
        evidence: '/EmbeddedFile stream detected',
        remediation: 'Inspect embedded attachments separately before extracting or running them.',
      });
    }
  }

  // 5. Bounded ZIP / OOXML Container Inspection via fflate
  let archiveEntryCount = 0;
  let archiveInspected = false;
  if (bytesMatch(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    completedChecks.push('Bounded ZIP / OOXML container scan');
    archiveInspected = true;

    if (hasEncryptedLocalZipHeader(bytes)) {
      findings.push({
        id: 'file_encrypted_zip',
        ruleId: 'file.archive.encrypted_entries',
        ruleVersion: FILE_RULES_VERSION,
        category: 'file',
        title: 'Password-Encrypted Archive Entries',
        description: 'Archive marks one or more entries as encrypted, preventing static content inspection inside browser memory.',
        severity: 'medium',
        source: 'deterministic',
        weight: 25,
        evidence: 'ZIP general-purpose flag bit 0 (encrypted) is set',
        remediation: 'Password-protected archives evade scanners; confirm contents with the sender before extracting.',
      });
    }

    const recordedEntries: UnzipFileInfo[] = [];
    let zipBombFlagged = false;
    let totalDeclaredBytes = 0;
    let decompressedBytes = 0;

    try {
      const extracted = unzipSync(bytes, {
        filter: (entry) => {
          archiveEntryCount += 1;
          if (recordedEntries.length < MAX_ARCHIVE_ENTRIES) {
            recordedEntries.push(entry);
          } else {
            zipBombFlagged = true;
          }

          totalDeclaredBytes += entry.originalSize || 0;
          const ratio = entry.originalSize / Math.max(1, entry.size);
          if (
            entry.originalSize > MAX_UNCOMPRESSED_BYTES ||
            totalDeclaredBytes > MAX_UNCOMPRESSED_BYTES ||
            (entry.originalSize > 1024 * 1024 && ratio > MAX_COMPRESSION_RATIO)
          ) {
            zipBombFlagged = true;
            return false;
          }

          const lowerEntry = entry.name.toLowerCase();
          const shouldReadXml =
            (lowerEntry.endsWith('.rels') || lowerEntry.endsWith('[content_types].xml')) &&
            entry.originalSize <= 512 * 1024 &&
            decompressedBytes + entry.originalSize <= MAX_TEXT_EXTRACT_BYTES &&
            (entry.compression === 0 || entry.compression === 8);

          if (shouldReadXml) {
            decompressedBytes += entry.originalSize;
            return true;
          }
          return false;
        },
      });

      if (zipBombFlagged) {
        findings.push({
          id: 'file_zip_bomb_anomaly',
          ruleId: 'file.archive.zip_bomb_cap',
          ruleVersion: FILE_RULES_VERSION,
          category: 'file',
          title: 'Archive Size / Compression Ratio Safety Cap Triggered',
          description: `Archive exceeded bounded inspection safety thresholds (${archiveEntryCount} entries, ${formatFileSize(totalDeclaredBytes)} declared uncompressed).`,
          severity: 'high',
          source: 'deterministic',
          weight: 42,
          evidence: `Entries=${archiveEntryCount}, DeclaredSize=${totalDeclaredBytes}`,
          remediation: 'Do not unpack archives with abnormal compression ratios on production hosts.',
        });
      }

      const macroHits: string[] = [];
      const archivedExecHits: string[] = [];
      const nestedArchiveHits: string[] = [];

      for (const entry of recordedEntries) {
        const lowerEntry = entry.name.toLowerCase();
        const entryExt = lowerEntry.includes('.') ? lowerEntry.split('.').pop() || '' : '';

        if (lowerEntry.endsWith('vbaproject.bin') || lowerEntry.includes('/macros/')) {
          macroHits.push(entry.name);
        } else if (EXECUTABLE_EXTENSIONS.has(entryExt)) {
          archivedExecHits.push(entry.name);
        } else if (NESTED_ARCHIVE_EXTENSIONS.has(entryExt)) {
          nestedArchiveHits.push(entry.name);
        }
      }

      if (macroHits.length > 0 || MACRO_OFFICE_EXTENSIONS.has(primaryExtension)) {
        findings.push({
          id: 'file_ooxml_vba_macro',
          ruleId: 'file.ooxml.vba_macro',
          ruleVersion: FILE_RULES_VERSION,
          category: 'file',
          title: 'Office VBA Macro Project Detected (vbaProject.bin)',
          description: 'Document container includes compiled VBA macro payloads capable of running scripts when macros are enabled.',
          severity: 'high',
          source: 'deterministic',
          weight: 42,
          evidence: macroHits.join(', ') || `Macro-enabled extension .${primaryExtension}`,
          remediation: 'Keep Office macros disabled when opening untrusted documents.',
        });
      }

      if (archivedExecHits.length > 0 && !['apk', 'jar'].includes(primaryExtension)) {
        findings.push({
          id: 'file_archive_executable_member',
          ruleId: 'file.archive.executable_member',
          ruleVersion: FILE_RULES_VERSION,
          category: 'file',
          title: 'Executable or Script Member Inside Archive',
          description: `Archive bundles executable or script payloads (${archivedExecHits.slice(0, 3).join(', ')}).`,
          severity: 'high',
          source: 'deterministic',
          weight: 44,
          evidence: archivedExecHits.slice(0, 5).join(', '),
          remediation: 'Do not extract or execute scripts/binaries from unsolicited archives.',
        });
      }

      if (nestedArchiveHits.length > 0) {
        findings.push({
          id: 'file_nested_archive',
          ruleId: 'file.archive.nested_archive',
          ruleVersion: FILE_RULES_VERSION,
          category: 'file',
          title: 'Nested Archive Container Inside ZIP',
          description: 'Contains another archive layer inside the outer archive, a technique sometimes used to bypass mail-gateway scanning.',
          severity: 'medium',
          source: 'heuristic',
          weight: 22,
          evidence: nestedArchiveHits.slice(0, 4).join(', '),
        });
      }

      // Inspect OOXML _rels/*.rels for external relationships (template injection / remote payloads)
      const externalRelTargets: string[] = [];
      for (const [entryName, data] of Object.entries(extracted)) {
        if (!entryName.toLowerCase().endsWith('.rels')) continue;
        const xml = new TextDecoder('utf-8', { fatal: false }).decode(data);
        const targetRe = /TargetMode\s*=\s*["']External["'][^>]*Target\s*=\s*["']([^"']+)["']|Target\s*=\s*["']([^"']+)["'][^>]*TargetMode\s*=\s*["']External["']/gi;
        let match: RegExpExecArray | null;
        while ((match = targetRe.exec(xml)) !== null) {
          const targetUrl = match[1] || match[2] || '';
          if (targetUrl && !targetUrl.toLowerCase().startsWith('mailto:')) {
            externalRelTargets.push(`${entryName} -> ${targetUrl}`);
          }
        }
      }

      if (externalRelTargets.length > 0) {
        findings.push({
          id: 'file_ooxml_external_relationship',
          ruleId: 'file.ooxml.external_relationship',
          ruleVersion: FILE_RULES_VERSION,
          category: 'file',
          title: 'External OOXML Remote Target Relationship',
          description: 'Document relationship XML (`_rels/*.rels`) references an external network target (`TargetMode="External"`), which can fetch remote templates or leak NTLM/IP telemetry on open.',
          severity: 'high',
          source: 'deterministic',
          weight: 40,
          evidence: externalRelTargets.slice(0, 3).join('; '),
          remediation: 'Open suspicious Office files in Protected View and avoid loading external remote templates.',
        });
      }
    } catch {
      findings.push({
        id: 'file_archive_parse_warning',
        ruleId: 'file.archive.malformed_or_unsupported',
        ruleVersion: FILE_RULES_VERSION,
        category: 'file',
        title: 'Archive Inspection Incomplete (Unsupported or Corrupted Stream)',
        description: 'Container began with ZIP headers but could not be unpacked cleanly within browser safety bounds.',
        severity: 'low',
        source: 'deterministic',
        weight: 10,
        evidence: 'ZIP parsing halted safely',
      });
    }
  } else if (OOXML_CONTAINER_EXTENSIONS.has(primaryExtension)) {
    findings.push({
      id: 'file_invalid_zip_header',
      ruleId: 'file.magic.invalid_archive_header',
      ruleVersion: FILE_RULES_VERSION,
      category: 'file',
      title: 'Missing ZIP / OOXML Container Signature',
      description: `File claims container extension .${primaryExtension} without standard PK header bytes.`,
      severity: 'medium',
      source: 'deterministic',
      weight: 22,
      evidence: `Declared=.${primaryExtension}`,
    });
  }

  // 6. Script / SVG / HTML Text Payload Inspection
  if (SCRIPT_SCAN_EXTENSIONS.has(primaryExtension)) {
    completedChecks.push('Script & markup indicator scan');
    const sampleSize = Math.min(bytes.length, 512 * 1024);
    const textBody = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, sampleSize));

    const scriptIndicators: string[] = [];
    if (/powershell.*-enc(?:odedcommand)?/i.test(textBody)) scriptIndicators.push('PowerShell EncodedCommand');
    if (/\b(?:Invoke-Expression|IEX|Invoke-WebRequest|DownloadString)\b/i.test(textBody)) scriptIndicators.push('Dynamic Download/Execution Cradle');
    if (/\b(?:WScript\.Shell|CreateObject\s*\(|ShellExecute)\b/i.test(textBody)) scriptIndicators.push('Windows Scripting Host Shell Call');
    if (primaryExtension === 'svg' && /<script[\s>]|onload\s*=|onerror\s*=/i.test(textBody)) scriptIndicators.push('Executable Script Embedded Inside SVG');

    if (scriptIndicators.length > 0) {
      findings.push({
        id: 'file_script_suspicious_api',
        ruleId: 'file.script.execution_cradle',
        ruleVersion: FILE_RULES_VERSION,
        category: 'file',
        title: `Suspicious Script Execution Indicators (.${primaryExtension})`,
        description: `Detected potentially dangerous scripting constructs inside .${primaryExtension} file content.`,
        severity: 'high',
        source: 'heuristic',
        weight: 42,
        evidence: scriptIndicators.join(', '),
        remediation: 'Review script source code line-by-line before executing; never run obfuscated scripts.',
      });
    }
  }

  // 7. Unrecognized Binary Honesty Notice
  if (!magic && !SCRIPT_SCAN_EXTENSIONS.has(primaryExtension) && primaryExtension !== 'txt' && primaryExtension !== 'csv' && primaryExtension !== 'json') {
    limitations.push('Unrecognized binary header format; no heuristic verdict guarantees this file is malware-free without endpoint AV / sandbox telemetry.');
  }

  const assessed = assessRisk({
    findings,
    completedChecks,
    unavailableChecks: ['VirusTotal SHA-256 hash lookup (pending)'],
    notApplicableChecks: ['Dynamic sandbox execution'],
  });

  if (assessed.riskLevel === 'High risk' || assessed.riskLevel === 'Confirmed malicious') {
    recommendedActions.push('Quarantine or delete this file immediately; do NOT execute or enable editing/macros.');
    recommendedActions.push('Submit the SHA-256 hash to VirusTotal / endpoint security operations rather than opening locally.');
  } else if (assessed.riskLevel === 'Suspicious') {
    recommendedActions.push('Confirm sender authenticity and scan with updated endpoint antivirus before opening.');
  } else {
    recommendedActions.push('No high-risk local structural indicators matched, though unrecognized/zero-day payloads require external reputation checks.');
  }

  return {
    toolId: 'file-analyzer',
    toolName: 'File Safety Analyzer',
    inputType: 'file',
    assessmentKind: 'threat',
    inputSummary: `${file.name} (${formatFileSize(file.size)})`,
    overallStatus: assessed.overallStatus,
    riskLevel: assessed.riskLevel,
    displayClassification: assessed.displayClassification,
    riskScore: assessed.riskScore,
    confidence: assessed.confidence,
    ruleEngineVersion: FILE_RULES_VERSION,
    checkCoverage: assessed.checkCoverage,
    findings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    externalVerificationStatus: 'Local static analysis complete; external SHA-256 lookup pending',
    timestamp: new Date().toISOString(),
    rawDetails: {
      fileName: file.name,
      fileSize: file.size,
      formattedSize: formatFileSize(file.size),
      extension: primaryExtension,
      mimeType: file.type || 'application/octet-stream',
      sha256,
      magicFormat: magic?.format || 'Unrecognized / Plain Text',
      archiveInspected,
      archiveEntryCount,
      scoreBreakdown: assessed.scoreBreakdown,
    },
  };
}
