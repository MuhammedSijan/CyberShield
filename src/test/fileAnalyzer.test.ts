import { describe, it, expect } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { analyzeFileSafety, MAX_FILE_BYTES } from '../services/securityEngine/fileAnalyzer';
import { extractFileMetadata } from '../services/securityEngine/resultAdapters';

describe('File and PDF Safety Analyzer Engine', () => {
  it('correctly assesses a clean standard PDF without active macros/scripts', async () => {
    const pdfContent = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n%%EOF';
    const cleanPdf = new File([pdfContent], 'legitimate_quarterly_report.pdf', {
      type: 'application/pdf',
    });

    const result = await analyzeFileSafety(cleanPdf);
    expect(result.overallStatus).toBe('clean');
    expect(['No obvious risk detected', 'Low risk']).toContain(result.riskLevel);
    expect(result.riskScore).toBeLessThan(25);
    const structFinding = result.findings.find(f => f.title.includes('Valid PDF Structure'));
    expect(structFinding).toBeDefined();
  });

  it('detects disguised executable disguised as a PDF (MZ header)', async () => {
    // Windows PE / MZ executable signature
    const mzBytes = new Uint8Array([0x4D, 0x5A, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    const disguisedExe = new File([mzBytes], 'invoice_2026.pdf', {
      type: 'application/pdf',
    });

    const result = await analyzeFileSafety(disguisedExe);
    expect(['High risk', 'Suspicious']).toContain(result.riskLevel);
    const mzFinding = result.findings.find(f => f.title.includes('Disguised Executable'));
    expect(mzFinding).toBeDefined();
    expect(mzFinding?.severity).toBe('critical');
  });

  it('detects embedded JavaScript inside PDF streams without false-positive malicious panic', async () => {
    const jsPdfContent = '%PDF-1.7\n<< /Type /Action /S /JavaScript /JS (app.alert("hello");) >>\n%%EOF';
    const jsPdf = new File([jsPdfContent], 'interactive_form.pdf', {
      type: 'application/pdf',
    });

    const result = await analyzeFileSafety(jsPdf);
    // Explains presence of JS as low severity rather than claiming it is a malicious trojan
    expect(result.riskLevel).toBe('Low risk');
    const jsFinding = result.findings.find(f => f.title.includes('Embedded PDF JavaScript'));
    expect(jsFinding).toBeDefined();
    expect(jsFinding?.severity).toBe('low');
  });

  it('detects /Launch external execution command inside PDF', async () => {
    const launchPdfContent = '%PDF-1.4\n<< /Type /Action /S /Launch /F (cmd.exe) >>\n%%EOF';
    const launchPdf = new File([launchPdfContent], 'document.pdf', {
      type: 'application/pdf',
    });

    const result = await analyzeFileSafety(launchPdf);
    expect(['High risk', 'Suspicious']).toContain(result.riskLevel);
    const launchFinding = result.findings.find(f => f.title.includes('Launch Action'));
    expect(launchFinding).toBeDefined();
    expect(launchFinding?.severity).toBe('high');
  });

  it('detects dangerous double extensions (e.g. filename.pdf.exe)', async () => {
    const doubleExtFile = new File(['binary content'], 'financial_statement.pdf.exe', {
      type: 'application/octet-stream',
    });

    const result = await analyzeFileSafety(doubleExtFile);
    expect(['High risk', 'Suspicious']).toContain(result.riskLevel);
    const extFinding = result.findings.find(f => f.title.includes('Double Extension'));
    expect(extFinding).toBeDefined();
    expect(extFinding?.severity).toBe('high');
  });

  it('does NOT flag legitimate multi-dot filenames (e.g. report.2026.v1.pdf)', async () => {
    const multiDotContent = '%PDF-1.4\nlegitimate content\n%%EOF';
    const multiDotFile = new File([multiDotContent], 'annual.budget.2026.pdf', {
      type: 'application/pdf',
    });

    const result = await analyzeFileSafety(multiDotFile);
    const extFinding = result.findings.find(f => f.title.includes('Double Extension'));
    expect(extFinding).toBeUndefined();
  });

  it('detects Office VBA macro containers (vbaProject.bin) and External OOXML relationships via fflate', async () => {
    const relsXml =
      '<?xml version="1.0"?><Relationships><Relationship Id="rId1" TargetMode="External" Target="https://evil.example/payload.dotm"/></Relationships>';
    const archiveBytes = zipSync({
      '[Content_Types].xml': strToU8('<Types/>'),
      'word/vbaProject.bin': new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]),
      'word/_rels/document.xml.rels': strToU8(relsXml),
    });
    const docx = new File([new Uint8Array(archiveBytes)], 'quarterly_invoice.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    const result = await analyzeFileSafety(docx);
    expect(result.findings.some((f) => f.ruleId === 'file.ooxml.vba_macro')).toBe(true);
    expect(result.findings.some((f) => f.ruleId === 'file.ooxml.external_relationship')).toBe(true);
    expect(['High risk', 'Suspicious']).toContain(result.riskLevel);
  });

  it('detects executable members bundled inside ZIP archives', async () => {
    const zipBytes = zipSync({
      'readme.txt': strToU8('Please run setup'),
      'setup_patch.exe': new Uint8Array([0x4d, 0x5a, 0x90, 0x00]),
    });
    const zipFile = new File([new Uint8Array(zipBytes)], 'bundle.zip', { type: 'application/zip' });

    const result = await analyzeFileSafety(zipFile);
    expect(result.findings.some((f) => f.ruleId === 'file.archive.executable_member')).toBe(true);
    expect(['High risk', 'Suspicious']).toContain(result.riskLevel);
  });

  it('detects Unicode RTLO/Bidi filename spoofing and script execution indicators inside SVG', async () => {
    const rtloFile = new File(['hello'], 'document\u202Efdp.exe', { type: 'application/octet-stream' });
    const rtloResult = await analyzeFileSafety(rtloFile);
    expect(rtloResult.findings.some((f) => f.ruleId === 'file.name.unicode_bidi_rtlo')).toBe(true);

    const evilSvg = new File(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], 'banner.svg', {
      type: 'image/svg+xml',
    });
    const svgResult = await analyzeFileSafety(evilSvg);
    expect(svgResult.findings.some((f) => f.ruleId === 'file.script.execution_cradle')).toBe(true);
  });

  it('flags password-encrypted ZIP entries via bit-0 local header detection', async () => {
    const rawZip = zipSync({ 'secret.txt': strToU8('locked') });
    // Set general purpose bit flag 0x0001 at offset 6 of local PK\x03\x04 header
    const encryptedBytes = new Uint8Array(rawZip);
    encryptedBytes[6] |= 0x01;
    const encZip = new File([encryptedBytes], 'encrypted_archive.zip', { type: 'application/zip' });

    const result = await analyzeFileSafety(encZip);
    expect(result.findings.some((f) => f.ruleId === 'file.archive.encrypted_entries')).toBe(true);
  });

  it('rejects files exceeding 100 MB cleanly before attempting ArrayBuffer hashing and extracts metadata accurately', async () => {
    const pdfContent = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF';
    const benignPdf = new File([pdfContent], 'report.pdf', { type: 'application/pdf' });
    const audit = await analyzeFileSafety(benignPdf);
    const view = extractFileMetadata(audit);
    expect(view.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(view.extension).toBe('pdf');
    expect(view.magicFormat).toContain('PDF');

    const fakeOversizedFile = {
      name: 'huge.iso',
      size: MAX_FILE_BYTES + 1,
      type: 'application/octet-stream',
      arrayBuffer: async () => new ArrayBuffer(0),
    } as unknown as File;
    const oversizedAudit = await analyzeFileSafety(fakeOversizedFile);
    expect(oversizedAudit.overallStatus).toBe('failed');
    expect(oversizedAudit.riskLevel).toBe('Analysis failed');
  });
});
