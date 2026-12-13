import { parse as parseTld } from 'tldts';

export interface ParsedEmailMetadata {
  isEmlFormat: boolean;
  fromHeader?: string;
  fromDomain?: string;
  replyToHeader?: string;
  replyToDomain?: string;
  returnPathHeader?: string;
  returnPathDomain?: string;
  subject?: string;
  authHeaderClaims: string[];
  hasReplyToMismatch: boolean;
  hasReturnPathMismatch: boolean;
  attachmentNames: string[];
  htmlLinks: Array<{ href: string; visibleText: string; isHrefMismatch: boolean }>;
  bodyText: string;
}

function extractEmailDomain(headerValue: string): string | undefined {
  const emailMatch = headerValue.match(/[A-Z0-9._%+-]+@([A-Z0-9.-]+\.[A-Z]{2,})/i);
  if (!emailMatch) return undefined;
  const host = emailMatch[1].toLowerCase();
  return parseTld(host).domain || host;
}

function unfoldHeaders(headerBlock: string): string {
  return headerBlock.replace(/\r?\n[ \t]+/g, ' ');
}

/**
 * Safely parses raw RFC 5322 / MIME `.eml` headers and extracts untrusted HTML links & attachments
 * strictly in memory without rendering or executing scripts.
 */
export function parseRawEmailContent(rawInput: string): ParsedEmailMetadata {
  const normalized = rawInput.replace(/\r\n/g, '\n');
  const headerSplitIdx = normalized.indexOf('\n\n');
  const firstLines = normalized.slice(0, 600);
  const looksLikeRfcHeaders =
    /^(?:from|subject|to|reply-to|return-path|received|mime-version|date|content-type):/im.test(firstLines) &&
    (/^(?:mime-version|received|return-path|authentication-results|content-type|dkim-signature):/im.test(normalized) ||
      (headerSplitIdx > 0 && /^(?:from|reply-to|subject):/im.test(normalized.slice(0, headerSplitIdx))));

  const headerText = looksLikeRfcHeaders && headerSplitIdx > 0
    ? unfoldHeaders(normalized.slice(0, headerSplitIdx))
    : '';
  const bodyText = looksLikeRfcHeaders && headerSplitIdx > 0
    ? normalized.slice(headerSplitIdx + 2)
    : normalized;

  const getHeader = (name: string): string | undefined => {
    if (!headerText) return undefined;
    const re = new RegExp(`^${name}:\\s*(.+)$`, 'im');
    const match = headerText.match(re);
    return match ? match[1].trim() : undefined;
  };

  const fromHeader = getHeader('From');
  const replyToHeader = getHeader('Reply-To');
  const returnPathHeader = getHeader('Return-Path');
  const subject = getHeader('Subject');

  const authHeaderClaims: string[] = [];
  if (headerText) {
    const authMatches = headerText.match(/^(?:Authentication-Results|Received-SPF):.+$/gim) || [];
    for (const line of authMatches.slice(0, 4)) {
      authHeaderClaims.push(line.trim().slice(0, 180));
    }
  }

  const fromDomain = fromHeader ? extractEmailDomain(fromHeader) : undefined;
  const replyToDomain = replyToHeader ? extractEmailDomain(replyToHeader) : undefined;
  const returnPathDomain = returnPathHeader ? extractEmailDomain(returnPathHeader) : undefined;

  const hasReplyToMismatch = Boolean(fromDomain && replyToDomain && fromDomain !== replyToDomain);
  const hasReturnPathMismatch = Boolean(fromDomain && returnPathDomain && fromDomain !== returnPathDomain);

  // Extract attachment filenames from Content-Disposition or filename="" headers
  const attachmentNames: string[] = [];
  const attachRe = /filename\s*=\s*"?([^";\r\n]+)"?/gi;
  let attMatch: RegExpExecArray | null;
  while ((attMatch = attachRe.exec(normalized)) !== null) {
    const fname = attMatch[1].trim();
    if (fname && !attachmentNames.includes(fname)) {
      attachmentNames.push(fname);
    }
  }

  // Inspect <a href="...">visible</a> patterns cleanly without DOM execution
  const htmlLinks: Array<{ href: string; visibleText: string; isHrefMismatch: boolean }> = [];
  const anchorRe = /<a\b[^>]*\bhref\s*=\s*["'](https?:\/\/[^"'\s>]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = anchorRe.exec(bodyText)) !== null) {
    const href = linkMatch[1].trim();
    const visibleText = linkMatch[2].replace(/<[^>]+>/g, '').trim();
    let isHrefMismatch = false;
    const textDomainMatch = visibleText.match(/\b([a-z0-9.-]+\.[a-z]{2,})\b/i);
    if (textDomainMatch) {
      try {
        const hrefDomain = parseTld(new URL(href).hostname).domain || new URL(href).hostname;
        const visibleDomain = parseTld(textDomainMatch[1].toLowerCase()).domain || textDomainMatch[1].toLowerCase();
        if (visibleDomain && hrefDomain && visibleDomain !== hrefDomain) {
          isHrefMismatch = true;
        }
      } catch {
        // Ignore unparseable anchor href
      }
    }
    htmlLinks.push({ href, visibleText: visibleText.slice(0, 100), isHrefMismatch });
    if (htmlLinks.length >= 15) break;
  }

  return {
    isEmlFormat: looksLikeRfcHeaders,
    fromHeader,
    fromDomain,
    replyToHeader,
    replyToDomain,
    returnPathHeader,
    returnPathDomain,
    subject,
    authHeaderClaims,
    hasReplyToMismatch,
    hasReturnPathMismatch,
    attachmentNames,
    htmlLinks,
    bodyText,
  };
}
