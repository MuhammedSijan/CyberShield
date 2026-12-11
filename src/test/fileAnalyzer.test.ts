import { describe, it, expect } from 'vitest';
import { analyzeFileSafety } from '../services/securityEngine/fileAnalyzer';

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
});
