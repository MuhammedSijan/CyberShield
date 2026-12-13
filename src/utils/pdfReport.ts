import type { ScanRecord } from '../firebase/scanService';
import type { User } from '../context/AuthContext';
import { getScanDisplayClassification, isPasswordEvaluationScan } from './scanClassification';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function badgeClass(riskLevel: ScanRecord['riskLevel']): string {
  switch (riskLevel) {
    case 'Confirmed malicious':
    case 'High risk':
      return 'badge-danger';
    case 'Suspicious':
      return 'badge-suspicious';
    case 'Inconclusive':
    case 'Analysis failed':
      return 'badge-muted';
    default:
      return 'badge-safe';
  }
}

/**
 * Generates an XSS-safe, printable PDF security report from recorded ScanRecords.
 * Contains only redacted metadata (never raw passwords or raw API secrets).
 */
export const generatePDFReport = (scans: ScanRecord[], user: User | null) => {
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const threatAndSecretScans = scans.filter((s) => !isPasswordEvaluationScan(s));
  const highRiskCount = threatAndSecretScans.filter(
    (s) => s.riskLevel === 'High risk' || s.riskLevel === 'Confirmed malicious'
  ).length;
  const suspiciousCount = threatAndSecretScans.filter((s) => s.riskLevel === 'Suspicious').length;
  const cleanOrLowCount = threatAndSecretScans.filter(
    (s) => s.riskLevel === 'No obvious risk detected' || s.riskLevel === 'Low risk'
  ).length;

  const userIdentity = user?.displayName
    ? `${escapeHtml(user.displayName)}${user.email ? ` (${escapeHtml(user.email)})` : ''}`
    : 'Guest Session';

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>CyberShield Security Report - ${escapeHtml(dateStr)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body {
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #202A24;
      background: #FFFFFF;
      margin: 0;
      padding: 0;
      font-size: 10.5pt;
      line-height: 1.45;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #477B60;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .brand { font-family: "Manrope", "Inter", sans-serif; font-size: 19pt; font-weight: 800; color: #202A24; }
    .brand span { color: #477B60; }
    .meta { font-size: 9pt; color: #68736C; margin-top: 2px; }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 20px;
    }
    .summary-card {
      border: 1px solid #E3E9E3;
      border-radius: 10px;
      padding: 10px;
      background: #F8FAF8;
    }
    .summary-card .label { font-size: 7.5pt; text-transform: uppercase; color: #68736C; font-weight: 700; }
    .summary-card .value { font-size: 15pt; font-weight: 800; margin-top: 2px; }
    .section-title {
      font-size: 11pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      border-bottom: 1px solid #E3E9E3;
      padding-bottom: 5px;
      margin: 18px 0 12px 0;
    }
    .report-card {
      border: 1px solid #E3E9E3;
      border-radius: 10px;
      padding: 12px;
      margin-bottom: 12px;
      page-break-inside: avoid;
    }
    .report-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;
    }
    .report-title { font-weight: 700; font-size: 10.5pt; }
    .badge { font-size: 8pt; font-weight: 700; padding: 2px 8px; border-radius: 99px; }
    .badge-safe { background: #EFF6F0; color: #246646; border: 1px solid #DDECE1; }
    .badge-suspicious { background: #FDF6EA; color: #9A681E; border: 1px solid #C58A35; }
    .badge-danger { background: #FDF0F0; color: #B83B3B; border: 1px solid #D65C5C; }
    .badge-muted { background: #F0F5F0; color: #68736C; border: 1px solid #E3E9E3; }
    .mono-box {
      font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
      background: #F8FAF8;
      padding: 5px 8px;
      border-radius: 6px;
      font-size: 8.5pt;
      word-break: break-all;
      margin: 6px 0;
    }
    .detail-row { font-size: 9pt; color: #202A24; margin-top: 4px; }
    ul { margin: 4px 0 0 18px; padding: 0; font-size: 8.8pt; color: #68736C; }
    .footer {
      margin-top: 24px;
      padding-top: 8px;
      border-top: 1px solid #E3E9E3;
      font-size: 8pt;
      color: #68736C;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Cyber<span>Shield</span></div>
      <div class="meta">Evidence-Based Security Analysis Report</div>
      <div class="meta">Account: ${userIdentity}</div>
    </div>
    <div style="text-align:right;">
      <div class="meta"><strong>Generated:</strong> ${escapeHtml(dateStr)}</div>
      <div class="meta">${escapeHtml(timeStr)}</div>
    </div>
  </div>

  <div class="summary-grid">
    <div class="summary-card">
      <div class="label">Total Scans</div>
      <div class="value">${scans.length}</div>
    </div>
    <div class="summary-card">
      <div class="label">Low / No Risk</div>
      <div class="value" style="color:#31845B;">${cleanOrLowCount}</div>
    </div>
    <div class="summary-card">
      <div class="label">Suspicious</div>
      <div class="value" style="color:#C58A35;">${suspiciousCount}</div>
    </div>
    <div class="summary-card">
      <div class="label">High / Malicious</div>
      <div class="value" style="color:#D65C5C;">${highRiskCount}</div>
    </div>
  </div>

  <div class="section-title">Scan Reports (${scans.length})</div>

  ${
    scans.length === 0
      ? '<p class="detail-row">No scan records available to export.</p>'
      : scans
          .map(
            (scan, i) => `
    <div class="report-card">
      <div class="report-top">
        <span class="report-title">${i + 1}. ${escapeHtml(scan.toolName)}</span>
        <span class="badge ${badgeClass(scan.riskLevel)}">${escapeHtml(getScanDisplayClassification(scan))} (${scan.riskScore}/100)</span>
      </div>
      <div class="mono-box">${escapeHtml(scan.inputSummary)}</div>
      <div class="detail-row"><strong>Timestamp:</strong> ${escapeHtml(new Date(scan.timestamp).toLocaleString())}</div>
      <div class="detail-row"><strong>External Verification:</strong> ${escapeHtml(scan.externalVerificationStatus)}</div>
      ${
        scan.findings.length > 0
          ? `<div class="detail-row"><strong>Findings:</strong></div>
             <ul>${scan.findings
               .slice(0, 8)
               .map(
                 (f) =>
                   `<li><strong>[${escapeHtml(f.severity.toUpperCase())}] ${escapeHtml(f.title)}:</strong> ${escapeHtml(f.description)}${f.evidence ? ` <em>(Evidence: ${escapeHtml(f.evidence)})</em>` : ''}</li>`
               )
               .join('')}</ul>`
          : '<div class="detail-row"><strong>Findings:</strong> No risk indicators triggered.</div>'
      }
      ${
        scan.recommendedActions.length > 0
          ? `<div class="detail-row"><strong>Recommendations:</strong></div>
             <ul>${scan.recommendedActions
               .slice(0, 5)
               .map((r) => `<li>${escapeHtml(r)}</li>`)
               .join('')}</ul>`
          : ''
      }
      ${
        scan.analysisLimitations.length > 0
          ? `<div class="detail-row"><strong>Limitations:</strong> ${escapeHtml(scan.analysisLimitations.join(' '))}</div>`
          : ''
      }
    </div>`
          )
          .join('')
  }

  <div class="footer">
    <span>CyberShield Security Platform</span>
    <span>Redacted Metadata Only (No Raw Passwords or API Secrets)</span>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(htmlContent);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1000);
    }, 350);
  } else {
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(htmlContent);
      win.document.close();
      setTimeout(() => win.print(), 350);
    }
  }
};
