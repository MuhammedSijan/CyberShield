import { parse as parseTld } from 'tldts';
import type { SecurityRuleDefinition } from '../../core/ruleTypes';
import type { ParsedEmailMetadata } from './emlParser';

export const PHISHING_RULES_VERSION = '2.1.0';

export interface PhishingInspectionContext {
  rawText: string;
  bodyText: string;
  emailMeta: ParsedEmailMetadata;
  extractedUrls: string[];
  suspiciousUrls: Array<{ url: string; score: number; riskLevel: string; reason: string }>;
  isAwarenessAdvisory: boolean;
  credentialHits: string[];
  urgencyHits: string[];
  financialHits: string[];
  impersonationHits: string[];
  lureHits: string[];
  regionalScamHits: string[];
  techSupportHits: string[];
  zeroWidthCount: number;
}

export const CREDENTIAL_HARVESTING_PATTERNS = [
  /password\s*(reset|change|expired|verify|enter|confirm|required)/i,
  /sign\s*in\s*(immediately|to\s*verify|to\s*unlock|to\s*confirm)/i,
  /login\s*(credentials|details|link|portal)/i,
  /verify\s*your\s*(account|identity|credentials|email|details|kyc|pan)/i,
  /security\s*check\s*(required|now)/i,
  /update\s*(payment\s*method|billing|account\s*details|kyc|pan)/i,
  /(share|send|provide|confirm|enter)\s*(your\s*)?(otp|one[- ]time\s*password|upi\s*pin|mpin|pin|cvv|2fa\s*code)/i,
];

export const URGENCY_FEAR_PATTERNS = [
  /account\s*(will\s*be|has\s*been)\s*(suspended|terminated|locked|closed|deleted|frozen|blocked)/i,
  /within\s*(24|48|12|6|2|1)\s*(hours|hrs|minutes)/i,
  /immediate\s*(action|response|verification)\s*required/i,
  /unauthorized\s*(activity|transaction|access|sign-in|login)\s*detected/i,
  /legal\s*(action|proceedings|charges|arrest|warrant)/i,
  /failure\s*to\s*(comply|verify|respond)\s*will\s*result/i,
  /prevent\s*(permanent\s*)?(closure|suspension|termination)/i,
  /(disconnection|disconnected)\s*(tonight|today|at\s*\d+\s*pm)/i,
];

export const FINANCIAL_COERCION_PATTERNS = [
  /(wire\s*transfer|bitcoin|crypto|gift\s*card|western\s*union|moneygram|usdt)/i,
  /unpaid\s*(invoice|tax|penalty|debt|customs\s*fee)\s*(due|overdue|required)/i,
  /(refund|parcel|package|delivery)\s*(processed|waiting|pending|held).*(click|pay|fee|claim)/i,
  /(lottery|inheritance|million\s*dollars|won\s*a\s*prize|lucky\s*draw|selected\s*winner)/i,
  /(registration|processing|security|documentation)\s*fee\s*(required|to\s*claim|for\s*internship|for\s*offer)/i,
  /receive\s*(prize|money|cashback|refund).*(enter|type|confirm)\s*(your\s*)?(upi\s*)?pin/i,
];

export const IMPERSONATION_PATTERNS = [
  /\b(paypal|bank\s*of\s*america|wells\s*fargo|chase|irs|internal\s*revenue|geek\s*squad|mcafee|norton|apple\s*support|microsoft\s*support|dhl|fedex|ups|netflix|amazon|sbi|hdfc|icici|axis\s*bank|trai|india\s*post|bluedart|delhivery|rbi)\b/i,
];

export const SOCIAL_ENGINEERING_LURES = [
  /paid\s*internship.*(no\s*interview|immediate\s*joining|deposit|registration\s*fee)/i,
  /work\s*from\s*home.*(earn\s*(?:\$|₹|rs\.?)?\d+.*daily|telegram|whatsapp)/i,
  /share\s*(this\s*message\s*)?with\s*\d+\s*(friends|groups|chats)/i,
  /guaranteed\s*(daily\s*)?(returns|profit).*(telegram|whatsapp|trading)/i,
  /(?:like|subscribe|rate\s*review).*(?:task|prepaid\s*task).*(?:telegram|whatsapp)/i,
  /(?:earn|income|reward).*(?:daily|per\s*day).*(?:telegram|whatsapp).*(?:task|prepaid)/i,
];

export const REGIONAL_INDIA_SCAM_PATTERNS = [
  /(kyc|pan\s*card|khata|sim\s*card).*(suspend|block|band|expire|update\s*(?:now|karo)|click)/i,
  /electricity\s*(power|meter|bill).*(disconnect|cut\s*off).*(tonight|\d+\s*pm|helpline)/i,
  /(trai|cbi|ncb|enforcement\s*directorate|mumbai\s*police).*(digital\s*arrest|money\s*laundering|illegal\s*parcel|fedex)/i,
  /(upi|gpay|phonepe|paytm).*(cashback|scratch\s*card|enter\s*pin\s*to\s*receive|reward\s*waiting|lottery\s*jeete)/i,
  /(wedding\s*invitation|rto\s*challan|e-?challan|pm\s*kisan|bank\s*kyc).*(\.apk|download\s*apk|install\s*app)/i,
];

export const TECH_SUPPORT_PATTERNS = [
  /(anydesk|teamviewer|quicksupport|rustdesk).*(download|install|share\s*code|refund)/i,
  /virus\s*detected.*call\s*(toll[- ]?free|support|\+?\d{7,})/i,
];

// Educational security-awareness disambiguation: e.g. "Never share your OTP or PIN with anyone"
const SECURITY_AWARENESS_PHRASES = [
  /\b(?:never|do\s*not|don't)\s+(?:share|give|reveal|disclose|enter)\s+(?:your\s+)?(?:otp|pin|cvv|password|passcode|credentials)/i,
  /\b(?:bank|staff|support|we)\s+will\s+never\s+ask\s+(?:you\s+)?for\s+(?:your\s+)?(?:otp|pin|password|cvv)/i,
  /\b(?:security\s+awareness|fraud\s+alert\s+tips|how\s+to\s+stay\s+safe|beware\s+of\s+scammers)\b/i,
];

export const BRAND_OFFICIAL_DOMAINS: Record<string, string[]> = {
  paypal: ['paypal.com'],
  chase: ['chase.com'],
  netflix: ['netflix.com'],
  amazon: ['amazon.com', 'amazon.co.uk', 'amazon.in'],
  dhl: ['dhl.com'],
  fedex: ['fedex.com'],
  ups: ['ups.com'],
  sbi: ['onlinesbi.sbi', 'sbi.co.in'],
  hdfc: ['hdfcbank.com'],
  icici: ['icicibank.com'],
  'india post': ['indiapost.gov.in'],
  'apple support': ['apple.com'],
  'microsoft support': ['microsoft.com'],
};

export function collectPatternMatches(text: string, patterns: RegExp[]): string[] {
  return patterns.map((p) => text.match(p)?.[0]).filter((x): x is string => Boolean(x));
}

export function detectSecurityAwarenessContext(text: string, hasSuspiciousUrl: boolean): boolean {
  if (hasSuspiciousUrl) return false;
  return SECURITY_AWARENESS_PHRASES.some((p) => p.test(text));
}

export const PHISHING_SECURITY_RULES: SecurityRuleDefinition<PhishingInspectionContext>[] = [
  {
    id: 'phish.email.reply_to_mismatch',
    name: 'Email Header Sender / Reply-To Mismatch',
    category: 'phishing',
    description: 'The email Reply-To or Return-Path domain differs from the From sender domain, a frequent BEC and reply-hijacking indicator.',
    severity: 'high',
    source: 'deterministic',
    weight: 38,
    version: PHISHING_RULES_VERSION,
    remediation: 'Verify the sender address manually before replying or trusting instructions.',
    evaluate: (ctx) => {
      if (!ctx.emailMeta.isEmlFormat) return null;
      if (ctx.emailMeta.hasReplyToMismatch) {
        return {
          evidence: `From: ${ctx.emailMeta.fromDomain} vs Reply-To: ${ctx.emailMeta.replyToDomain}`,
        };
      }
      if (ctx.emailMeta.hasReturnPathMismatch) {
        return {
          overrideSeverity: 'medium',
          overrideTitle: 'Email Sender / Return-Path Domain Difference',
          evidence: `From: ${ctx.emailMeta.fromDomain} vs Return-Path: ${ctx.emailMeta.returnPathDomain}`,
        };
      }
      return null;
    },
  },
  {
    id: 'phish.email.html_href_mismatch',
    name: 'HTML Link Destination Mismatch',
    category: 'phishing',
    description: 'An HTML anchor tag displays a trusted-looking domain in its link text while pointing to a different destination domain in href.',
    severity: 'high',
    source: 'deterministic',
    weight: 42,
    version: PHISHING_RULES_VERSION,
    remediation: 'Never trust link label text inside HTML messages; always inspect the underlying href destination.',
    evaluate: (ctx) => {
      const mismatched = ctx.emailMeta.htmlLinks.filter((l) => l.isHrefMismatch);
      if (mismatched.length === 0) return null;
      return {
        evidence: `"${mismatched[0].visibleText}" -> ${mismatched[0].href}`,
      };
    },
  },
  {
    id: 'phish.email.executable_attachment',
    name: 'High-Risk Email Attachment Extension Declared',
    category: 'phishing',
    description: 'Email metadata references an attachment with a script or executable file extension.',
    severity: 'high',
    source: 'deterministic',
    weight: 40,
    version: PHISHING_RULES_VERSION,
    remediation: 'Do not open unexpected attachments directly; verify with the sender and scan via endpoint AV.',
    evaluate: (ctx) => {
      const risky = ctx.emailMeta.attachmentNames.filter((name) =>
        /\.(exe|bat|cmd|vbs|js|jse|wsf|ps1|hta|scr|iso|img|html?)$/i.test(name)
      );
      return risky.length > 0 ? { evidence: risky.join(', ') } : null;
    },
  },
  {
    id: 'phish.awareness_context',
    name: 'Security-Awareness Advisory Context',
    category: 'phishing',
    description: 'Message includes explicit defensive guidance reminding recipients never to share OTPs, PINs, or passwords.',
    severity: 'info',
    source: 'heuristic',
    weight: 0,
    version: PHISHING_RULES_VERSION,
    remediation: 'Confirm the sender domain if unsure, even when the notice shares general security reminders.',
    evaluate: (ctx) =>
      ctx.isAwarenessAdvisory
        ? { evidence: 'Defensive security reminder detected (no suspicious links attached)' }
        : null,
  },
  {
    id: 'phish.urgency_coercion',
    name: 'Urgency & Coercive Pressure',
    category: 'phishing',
    description: 'Applies artificial deadlines or account-suspension/legal threats to discourage careful verification.',
    severity: 'low',
    source: 'heuristic',
    weight: 12,
    version: PHISHING_RULES_VERSION,
    remediation: 'Pause before reacting to artificial deadlines; contact the organization via an official channel.',
    evaluate: (ctx) => {
      if (ctx.urgencyHits.length === 0 || ctx.isAwarenessAdvisory) return null;
      const escalates = ctx.credentialHits.length > 0 || ctx.financialHits.length > 0 || ctx.regionalScamHits.length > 0;
      return {
        overrideSeverity: escalates ? 'high' : 'low',
        evidence: ctx.urgencyHits.slice(0, 3).join('; '),
      };
    },
  },
  {
    id: 'phish.credential_harvesting',
    name: 'Credential Harvesting Intent (Password / OTP / PIN)',
    category: 'phishing',
    description: 'Solicits account login credentials, passwords, OTP codes, CVVs, or UPI PIN verification.',
    severity: 'medium',
    source: 'heuristic',
    weight: 28,
    version: PHISHING_RULES_VERSION,
    remediation: 'Never enter passwords, OTPs, or PINs from unsolicited message links.',
    evaluate: (ctx) => {
      if (ctx.credentialHits.length === 0 || ctx.isAwarenessAdvisory) return null;
      const hasUrgent = ctx.urgencyHits.length > 0;
      const hasLinks = ctx.extractedUrls.length > 0;
      return {
        overrideSeverity: hasUrgent && hasLinks ? 'critical' : hasUrgent || hasLinks ? 'high' : 'medium',
        evidence: ctx.credentialHits.slice(0, 3).join('; '),
      };
    },
  },
  {
    id: 'phish.financial_coercion',
    name: 'Financial & Payment Coercion',
    category: 'phishing',
    description: 'References urgent wire transfers, gift cards, cryptocurrency, customs fees, or prize claims.',
    severity: 'medium',
    source: 'heuristic',
    weight: 26,
    version: PHISHING_RULES_VERSION,
    remediation: 'Never pay upfront fees or send irreversible crypto/gift-card transfers based on message requests.',
    evaluate: (ctx) => {
      if (ctx.financialHits.length === 0) return null;
      return {
        overrideSeverity: ctx.urgencyHits.length > 0 ? 'high' : 'medium',
        evidence: ctx.financialHits.slice(0, 3).join('; '),
      };
    },
  },
  {
    id: 'phish.regional_scam',
    name: 'Regional Payment / KYC / Utility / Impersonation Scam',
    category: 'phishing',
    description: 'Matches regional scam patterns (UPI collect/PIN reward, KYC/PAN block, electricity disconnect, or fake law-enforcement digital-arrest coercion).',
    severity: 'high',
    source: 'heuristic',
    weight: 42,
    version: PHISHING_RULES_VERSION,
    remediation: 'Remember: receiving UPI money NEVER requires entering a UPI PIN, and law enforcement does not conduct video/phone arrests demanding wire transfers.',
    evaluate: (ctx) =>
      ctx.regionalScamHits.length > 0 && !ctx.isAwarenessAdvisory
        ? { evidence: ctx.regionalScamHits.slice(0, 2).join('; ') }
        : null,
  },
  {
    id: 'phish.social_engineering_lure',
    name: 'Scam / Social Engineering Pattern',
    category: 'phishing',
    description: 'Matches unsolicited paid-internship fee scams, daily-income chat lures, or viral message forwarding schemes.',
    severity: 'high',
    source: 'heuristic',
    weight: 38,
    version: PHISHING_RULES_VERSION,
    remediation: 'Legitimate internships and employers do not require upfront registration deposits over messaging apps.',
    evaluate: (ctx) =>
      ctx.lureHits.length > 0 ? { evidence: ctx.lureHits.slice(0, 2).join('; ') } : null,
  },
  {
    id: 'phish.tech_support_remote',
    name: 'Tech Support & Remote Access Coercion',
    category: 'phishing',
    description: 'Pressures the recipient to call an unverified helpline or install remote desktop control software.',
    severity: 'high',
    source: 'heuristic',
    weight: 40,
    version: PHISHING_RULES_VERSION,
    remediation: 'Never grant remote screen control to unsolicited callers or support popups.',
    evaluate: (ctx) =>
      ctx.techSupportHits.length > 0 ? { evidence: ctx.techSupportHits.slice(0, 2).join('; ') } : null,
  },
  {
    id: 'phish.unicode_obfuscation',
    name: 'Invisible Zero-Width Unicode Obfuscation',
    category: 'phishing',
    description: 'Contains hidden zero-width characters commonly inserted inside brand words or URLs to evade simple keyword filters.',
    severity: 'medium',
    source: 'deterministic',
    weight: 22,
    version: PHISHING_RULES_VERSION,
    remediation: 'Inspect sender identity carefully when hidden zero-width spacing appears in alerts.',
    evaluate: (ctx) =>
      ctx.zeroWidthCount >= 2 ? { evidence: `${ctx.zeroWidthCount} invisible zero-width character(s)` } : null,
  },
  {
    id: 'phish.suspicious_link',
    name: 'Suspicious Link Embedded',
    category: 'phishing',
    description: 'Embedded URL triggered structural or impersonation risk indicators.',
    severity: 'medium',
    source: 'deterministic',
    weight: 26,
    version: PHISHING_RULES_VERSION,
    remediation: 'Do not visit embedded links; open official websites manually via bookmarks.',
    evaluate: (ctx) => {
      if (ctx.suspiciousUrls.length === 0) return null;
      return {
        overrideSeverity: ctx.suspiciousUrls.some((u) => u.score >= 40) ? 'high' : 'medium',
        overrideDescription: `${ctx.suspiciousUrls.length} embedded URL(s) triggered structural risk indicators (${ctx.suspiciousUrls[0].reason}).`,
        evidence: ctx.suspiciousUrls.map((u) => `${u.url} (${u.riskLevel})`).join(' | '),
      };
    },
  },
  {
    id: 'phish.brand_link_mismatch',
    name: 'Brand Impersonation with Mismatched Domain Link',
    category: 'phishing',
    description: 'References a well-known institution or brand while embedded URLs route to unrelated or unverified domains.',
    severity: 'high',
    source: 'heuristic',
    weight: 40,
    version: PHISHING_RULES_VERSION,
    remediation: 'Open the official app or type the verified brand domain directly instead of following message links.',
    evaluate: (ctx) => {
      if (ctx.impersonationHits.length === 0 || ctx.extractedUrls.length === 0 || ctx.isAwarenessAdvisory) {
        return null;
      }
      const claimedBrand = ctx.impersonationHits[0].toLowerCase();
      const expectedDomains = BRAND_OFFICIAL_DOMAINS[claimedBrand];
      let officialMatchFound = false;

      for (const urlStr of ctx.extractedUrls) {
        try {
          const parsedHost = new URL(urlStr).hostname.toLowerCase();
          const apex = parseTld(parsedHost).domain || parsedHost;
          if (expectedDomains) {
            if (expectedDomains.some((d) => apex === d || parsedHost.endsWith(`.${d}`))) {
              officialMatchFound = true;
            }
          } else if (apex.includes(claimedBrand.replace(/\s+/g, ''))) {
            officialMatchFound = true;
          }
        } catch {
          // ignore
        }
      }

      if (officialMatchFound) return null;
      return {
        overrideDescription: `References "${ctx.impersonationHits[0]}", while embedded links resolve to unrelated or unverified domains.`,
        evidence: `Claimed: ${ctx.impersonationHits[0]} | Links: ${ctx.extractedUrls.slice(0, 2).join(', ')}`,
      };
    },
  },
];
