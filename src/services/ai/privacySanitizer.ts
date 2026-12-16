export interface UrlPrivacyInspection {
  sanitizedUrl: string;
  domainOnlyUrl: string;
  hadSensitiveElements: boolean;
  warnings: string[];
}

export interface MessageRedactionResult {
  redactedText: string;
  redactionCount: number;
  categoriesRedacted: string[];
}

const SENSITIVE_QUERY_KEYS = new Set([
  'password',
  'passwd',
  'pwd',
  'secret',
  'token',
  'access_token',
  'id_token',
  'refresh_token',
  'api_key',
  'apikey',
  'auth',
  'session',
  'sessionid',
  'sid',
  'otp',
  'pin',
  'sig',
  'signature',
  'code',
  'state',
  'nonce',
  'key',
  'credential',
  'expires',
  'x-amz-signature',
  'x-amz-credential',
  'x-amz-security-token',
  'sv',
  'se',
  'sr',
  'sp',
]);

const SENSITIVE_PATH_PREFIX_RE =
  /(\/(?:reset[-_]?password|verify[-_]?(?:email|token|account)?|auth\/callback|magic[-_]?link|d|file\/d|share|invite)\/)([^/?#]{6,})/gi;

export function inspectAndSanitizeUrlForExternal(rawUrl: string): UrlPrivacyInspection {
  try {
    const u = new URL(rawUrl);
    const warnings: string[] = [];
    let hadSensitiveElements = false;

    if (u.username || u.password) {
      u.username = '';
      u.password = '';
      hadSensitiveElements = true;
      warnings.push('Stripped embedded URL username/password credentials.');
    }

    if (u.hash) {
      u.hash = '';
      hadSensitiveElements = true;
      warnings.push('Stripped URL fragment (#...) to prevent leaking SPA or OAuth tokens.');
    }

    for (const [key, val] of Array.from(u.searchParams.entries())) {
      const lowerKey = key.toLowerCase();
      if (SENSITIVE_QUERY_KEYS.has(lowerKey)) {
        u.searchParams.set(key, 'REDACTED');
        hadSensitiveElements = true;
        warnings.push(`Redacted sensitive query parameter "${key}".`);
      } else if (val.length >= 24 && /^[A-Za-z0-9._~+/=-]{24,}$/.test(val)) {
        u.searchParams.set(key, 'REDACTED_TOKEN');
        hadSensitiveElements = true;
        warnings.push(`Redacted high-entropy token value in query parameter "${key}".`);
      }
    }

    const updatedPath = u.pathname
      .replace(SENSITIVE_PATH_PREFIX_RE, (_full, prefix: string) => {
        hadSensitiveElements = true;
        warnings.push('Redacted token/document identifier segment inside URL path.');
        return `${prefix}REDACTED_ID`;
      })
      .replace(/\/[A-Za-z0-9_-]{32,}(?=\/|$)/g, () => {
        hadSensitiveElements = true;
        warnings.push('Redacted long opaque identifier in URL path.');
        return '/REDACTED_TOKEN';
      });
    u.pathname = updatedPath;

    const domainOnlyUrl = `${u.protocol}//${u.hostname}${u.port ? `:${u.port}` : ''}/`;

    return {
      sanitizedUrl: u.toString(),
      domainOnlyUrl,
      hadSensitiveElements,
      warnings: Array.from(new Set(warnings)),
    };
  } catch {
    return {
      sanitizedUrl: rawUrl.slice(0, 256),
      domainOnlyUrl: '',
      hadSensitiveElements: true,
      warnings: ['Could not parse URL cleanly; clipped string length for safety.'],
    };
  }
}

export function redactSensitiveMessageContent(rawText: string): MessageRedactionResult {
  let text = rawText.trim().slice(0, 6000);
  let redactionCount = 0;
  const categories = new Set<string>();

  // 1. Redact email addresses
  text = text.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, () => {
    redactionCount += 1;
    categories.add('email addresses');
    return '[REDACTED_EMAIL]';
  });

  // 2. Redact phone numbers (international or 10+ digit formats)
  text = text.replace(/(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})\b/g, () => {
    redactionCount += 1;
    categories.add('phone numbers');
    return '[REDACTED_PHONE]';
  });

  // 3. Redact OTP / PIN codes near explicit OTP/PIN keywords
  text = text.replace(
    /(\b(?:otp|one[- ]time\s*password|upi\s*pin|mpin|pin|verification\s*code|passcode)\b\s*(?:is|:|=|-)?\s*)(\d{4,8})\b/gi,
    (_m, prefix: string) => {
      redactionCount += 1;
      categories.add('OTP/PIN codes');
      return `${prefix}[REDACTED_CODE]`;
    }
  );

  // 4. Redact long bank/card account numbers (12-19 digits with optional spaces/dashes)
  text = text.replace(/\b(?:\d[ -]?){12,18}\d\b/g, () => {
    redactionCount += 1;
    categories.add('card/account numbers');
    return '[REDACTED_ACCOUNT]';
  });

  // 5. Redact sensitive tokens inside embedded URLs
  text = text.replace(/https?:\/\/[^\s"'<>)]+/gi, (matchedUrl) => {
    const cleaned = inspectAndSanitizeUrlForExternal(matchedUrl);
    if (cleaned.hadSensitiveElements) {
      redactionCount += 1;
      categories.add('URL tokens/credentials');
    }
    return cleaned.sanitizedUrl;
  });

  // 6. Redact bearer tokens / provider API keys if accidentally pasted
  text = text.replace(
    /\b(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{35}|eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})\b/g,
    () => {
      redactionCount += 1;
      categories.add('API tokens/credentials');
      return '[REDACTED_SECRET]';
    }
  );

  return {
    redactedText: text,
    redactionCount,
    categoriesRedacted: Array.from(categories),
  };
}
