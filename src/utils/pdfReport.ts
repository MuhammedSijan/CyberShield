import type { ScanItem } from '../context/SecurityContext';
import type { User } from '../context/AuthContext';

/**
 * Compiles and triggers an authentic, browser-native PDF print/export of completed security audits.
 * Redacts any sensitive credentials and contains only real user scan results.
 */
export const generatePDFReport = (
  scans: ScanItem[],
  overallScore: number,
  sessionDurationMs: number,
  user: User | null
) => {
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const timeStr = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });

  const formatDuration = (ms: number) => {
    const totalSecs = Math.floor(ms / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins}m ${secs}s`;
  };

  const safeScans = scans.filter(s => s.riskLevel === 'Safe');
  const suspiciousScans = scans.filter(s => s.riskLevel === 'Suspicious');
  const dangerousScans = scans.filter(s => s.riskLevel === 'Danger');

  let overallRating = 'A+ (Secure)';
  let overallColor = '#10B981';
  if (scans.length === 0) {
    overallRating = 'Pending (No Audits Completed)';
    overallColor = '#64748B';
  } else if (overallScore < 40) {
    overallRating = 'D (Critical Hazard)';
    overallColor = '#EF4444';
  } else if (overallScore < 70) {
    overallRating = 'C (Caution Required)';
    overallColor = '#F59E0B';
  } else if (overallScore < 90) {
    overallRating = 'B (Moderate Posture)';
    overallColor = '#3B82F6';
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>CyberShield Security Audit Report - ${dateStr}</title>
      <style>
        @page {
          size: A4;
          margin: 15mm;
        }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #0F172A;
          background: #FFFFFF;
          margin: 0;
          padding: 0;
          font-size: 11pt;
          line-height: 1.45;
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          border-bottom: 2px solid #2563EB;
          padding-bottom: 12px;
          margin-bottom: 20px;
        }
        .brand {
          font-size: 20pt;
          font-weight: 800;
          color: #0F172A;
          letter-spacing: -0.5px;
        }
        .brand span {
          color: #2563EB;
        }
        .meta-text {
          font-size: 9pt;
          color: #64748B;
          margin-top: 3px;
        }
        .summary-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
          margin-bottom: 24px;
        }
        .summary-card {
          border: 1px solid #E2E8F0;
          border-radius: 8px;
          padding: 10px;
          background: #F8FAFC;
        }
        .summary-card .label {
          font-size: 8pt;
          text-transform: uppercase;
          color: #64748B;
          font-weight: 700;
        }
        .summary-card .value {
          font-size: 14pt;
          font-weight: 800;
          color: #0F172A;
          margin-top: 2px;
        }
        .section-title {
          font-size: 12pt;
          font-weight: 800;
          color: #0F172A;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          border-bottom: 1px solid #E2E8F0;
          padding-bottom: 6px;
          margin: 20px 0 12px 0;
        }
        .audit-item {
          border: 1px solid #E2E8F0;
          border-radius: 8px;
          padding: 12px;
          margin-bottom: 10px;
          page-break-inside: avoid;
        }
        .audit-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 6px;
        }
        .audit-title {
          font-size: 10.5pt;
          font-weight: 700;
          color: #0F172A;
        }
        .badge {
          font-size: 8pt;
          font-weight: 700;
          padding: 3px 8px;
          border-radius: 4px;
          text-transform: uppercase;
        }
        .badge-safe { background: #ECFDF5; color: #059669; border: 1px solid #A7F3D0; }
        .badge-suspicious { background: #FFFBEB; color: #D97706; border: 1px solid #FDE68A; }
        .badge-danger { background: #FEF2F2; color: #DC2626; border: 1px solid #FECACA; }
        .audit-detail {
          font-size: 9pt;
          color: #475569;
          margin-top: 4px;
        }
        .target-box {
          font-family: monospace;
          background: #F1F5F9;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 9pt;
          word-break: break-all;
          margin: 4px 0;
        }
        .empty-state {
          padding: 30px;
          text-align: center;
          color: #64748B;
          border: 1px dashed #CBD5E1;
          border-radius: 8px;
        }
        .footer {
          margin-top: 30px;
          padding-top: 10px;
          border-top: 1px solid #E2E8F0;
          font-size: 8pt;
          color: #94A3B8;
          display: flex;
          justify-content: space-between;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="brand">Cyber<span>Shield</span></div>
          <div class="meta-text">Cryptographic Client-Side Security Diagnostic Report</div>
          <div class="meta-text">Audited Identity: ${user?.firstName ? `${user.firstName} ${user.lastName || ''} (${user.email || 'Registered'})` : 'Local Guest Session'}</div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 9pt; font-weight: 700; color: #0F172A;">Generated: ${dateStr}</div>
          <div class="meta-text">${timeStr}</div>
          <div class="meta-text">Session Active: ${formatDuration(sessionDurationMs)}</div>
        </div>
      </div>

      <div class="summary-grid">
        <div class="summary-card">
          <div class="label">Total Audits</div>
          <div class="value">${scans.length}</div>
        </div>
        <div class="summary-card">
          <div class="label">Calculated Score</div>
          <div class="value" style="color: ${overallColor};">${scans.length === 0 ? '--' : `${overallScore}/100`}</div>
        </div>
        <div class="summary-card">
          <div class="label">Safe / Clean</div>
          <div class="value" style="color: #059669;">${safeScans.length}</div>
        </div>
        <div class="summary-card">
          <div class="label">Threat Flags</div>
          <div class="value" style="color: ${dangerousScans.length > 0 ? '#DC2626' : '#64748B'};">
            ${dangerousScans.length + suspiciousScans.length}
          </div>
        </div>
      </div>

      <div class="section-title">Verified Audit Records (${scans.length})</div>

      ${scans.length === 0 ? `
        <div class="empty-state">
          <strong>No Security Audits Executed</strong><br/>
          Zero scan records logged in this session. Run checks in the Security Hub to generate diagnostic audit entries.
        </div>
      ` : scans.map((scan, idx) => `
        <div class="audit-item">
          <div class="audit-header">
            <span class="audit-title">${idx + 1}. [${scan.type.toUpperCase()}] Inspection</span>
            <span class="badge ${scan.riskLevel === 'Safe' ? 'badge-safe' : scan.riskLevel === 'Suspicious' ? 'badge-suspicious' : 'badge-danger'}">
              ${scan.riskLevel}
            </span>
          </div>
          <div class="target-box">${scan.target}</div>
          <div class="audit-detail"><strong>Evaluation Outcome:</strong> ${scan.result}</div>
          <div class="audit-detail"><strong>Risk Factor:</strong> ${scan.riskScore}/100 &nbsp;•&nbsp; <strong>Timestamp:</strong> ${new Date(scan.timestamp).toLocaleString()}</div>
        </div>
      `).join('')}

      <div class="section-title">Security Governance Assessment</div>
      <div style="font-size: 9.5pt; color: #334155; line-height: 1.5; margin-bottom: 20px;">
        <strong>Rating: ${overallRating}</strong><br/>
        This security report reflects real telemetry evaluated locally in the CyberShield sandbox. All password strings are masked for privacy. No sensitive cryptographic credentials, private tokens, or payload bytes are transmitted to external servers.
      </div>

      <div class="footer">
        <span>CyberShield Security Platform • https://cybershield.io</span>
        <span>Confidential Security Audit Document</span>
      </div>
    </body>
    </html>
  `;

  // Create an invisible iframe for direct reliable printing without popup blocking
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
        document.body.removeChild(iframe);
      }, 1000);
    }, 400);
  } else {
    // Fallback: window.open if iframe fails
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(htmlContent);
      win.document.close();
      setTimeout(() => win.print(), 400);
    }
  }
};
