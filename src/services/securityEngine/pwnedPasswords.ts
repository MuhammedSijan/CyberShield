export interface PwnedPasswordCheckResult {
  status: 'breached' | 'not_found' | 'unavailable';
  breachCount: number;
  sha1Prefix: string;
  checkedAt: string;
  note: string;
}

/**
 * Computes UTF-8 SHA-1 in browser memory strictly for the Have I Been Pwned
 * Pwned Passwords v3 k-anonymity range protocol (never for password storage).
 * Sends ONLY the first 5 uppercase hex chars with `Add-Padding: true`.
 */
export async function checkPasswordPwnedKAnonymity(
  password: string,
  fetchImpl: typeof fetch = fetch
): Promise<PwnedPasswordCheckResult> {
  if (!password) {
    return {
      status: 'unavailable',
      breachCount: 0,
      sha1Prefix: '',
      checkedAt: new Date().toISOString(),
      note: 'No password input provided for k-anonymity check.',
    };
  }

  try {
    if (typeof crypto === 'undefined' || !crypto.subtle) {
      throw new Error('Web Crypto subtle API unavailable');
    }

    const encoded = new TextEncoder().encode(password);
    const digest = await crypto.subtle.digest('SHA-1', encoded);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();

    const prefix = hex.slice(0, 5);
    const suffix = hex.slice(5);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    let response: Response;
    try {
      response = await fetchImpl(`https://api.pwnedpasswords.com/range/${prefix}`, {
        method: 'GET',
        headers: {
          'Add-Padding': 'true',
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      return {
        status: 'unavailable',
        breachCount: 0,
        sha1Prefix: prefix,
        checkedAt: new Date().toISOString(),
        note: `Pwned Passwords service returned HTTP ${response.status}; strength estimate remains active locally.`,
      };
    }

    const body = await response.text();
    for (const rawLine of body.split('\n')) {
      const line = rawLine.trim();
      if (!line) continue;
      const [candidateSuffix, rawCount] = line.split(':');
      const count = Number.parseInt(rawCount || '0', 10);
      // Add-Padding injects fake suffixes with count === 0; discard them safely
      if (candidateSuffix === suffix && Number.isFinite(count) && count > 0) {
        return {
          status: 'breached',
          breachCount: count,
          sha1Prefix: prefix,
          checkedAt: new Date().toISOString(),
          note: `Matched in known public data breaches (${count.toLocaleString()} occurrences) via k-anonymity lookup. Change this password everywhere it is used.`,
        };
      }
    }

    return {
      status: 'not_found',
      breachCount: 0,
      sha1Prefix: prefix,
      checkedAt: new Date().toISOString(),
      note: 'No matching record found in Pwned Passwords known breach corpus (checked 5-char prefix locally). Not a guarantee against private leaks.',
    };
  } catch {
    return {
      status: 'unavailable',
      breachCount: 0,
      sha1Prefix: '',
      checkedAt: new Date().toISOString(),
      note: 'Could not reach Pwned Passwords k-anonymity service (offline or blocked). Local strength evaluation completed normally.',
    };
  }
}
