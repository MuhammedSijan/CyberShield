export interface LocalGuidanceEntry {
  id: string;
  title: string;
  keywords: RegExp[];
  answer: string;
  indicators: string[];
  recommendations: string[];
}

const LOCAL_SECURITY_KB: LocalGuidanceEntry[] = [
  {
    id: 'phishing-links',
    title: 'How to Inspect Suspicious Links Before Clicking',
    keywords: [
      /\bphishing\b/i,
      /\bspot\b.*\blink/i,
      /\bcheck\b.*\burl\b/i,
      /\bsuspicious\s+link/i,
      /\btyposquatting\b/i,
    ],
    answer: `**Local Guidance — Evaluating Suspicious Links**

1. **Read Right-to-Left to Find the Apex Domain:** The real owner sits immediately before the public suffix (e.g., in \`paypal.com.verify-login.xyz\`, the registered owner is \`verify-login.xyz\`, not PayPal).
2. **Watch for Lookalikes & Punycode:** Attackers swap \`l\` with \`1\`, \`o\` with \`0\`, or substitute Cyrillic/Greek characters encoded as \`xn--...\` labels.
3. **Inspect Embedded Credentials (\`@\`) & Redirect Parameters:** URLs like \`https://brand.com@evil.example\` route to \`evil.example\`. Query keys such as \`?redirect=\` can forward you off-site.
4. **Verify via Official Bookmarks:** When an alert claims urgency (account lock, overdue invoice), close the link and sign in via your own saved bookmark or app.`,
    indicators: ['Apex domain mismatch', 'Lookalike / IDN Punycode characters', 'Urgency & redirect lures'],
    recommendations: [
      'Inspect links inside CyberShield URL Analyzer before opening them.',
      'Navigate directly via official bookmarks instead of clicking message URLs.',
    ],
  },
  {
    id: 'https-padlock',
    title: 'Why HTTPS Does Not Prove a Website Is Safe',
    keywords: [/\bhttps\b/i, /\bpadlock\b/i, /\bssl\b/i, /\btls\b/i, /\bcertificate\b/i],
    answer: `**Local Guidance — HTTPS vs. Trustworthiness**

- **What HTTPS Protects:** TLS encrypts traffic in transit between your browser and the destination server so local Wi-Fi eavesdroppers cannot read or alter it.
- **What HTTPS Does NOT Prove:** Anyone can obtain a valid TLS certificate for a brand-new phishing or typosquatted domain (such as \`paypa1-support.xyz\`) in minutes.
- **Actionable Rule:** Treat HTTPS as a baseline transport minimum, never as proof that the domain owner is legitimate.`,
    indicators: ['Encrypted transport only', 'Does not verify sender/brand legitimacy'],
    recommendations: [
      'Always verify the registered apex domain alongside HTTPS.',
      'Check multi-signal indicators in URL Analyzer rather than relying on the browser padlock.',
    ],
  },
  {
    id: 'pdf-actions',
    title: 'Understanding Dangerous PDF /Launch, /JavaScript & /OpenAction Objects',
    keywords: [/\bpdf\b/i, /\/launch/i, /\/javascript/i, /\/openaction/i, /\bembeddedfile\b/i],
    answer: `**Local Guidance — Active PDF Structural Indicators**

- **\`/Launch\`:** Attempts to execute an external local binary or OS command (\`cmd.exe\`, PowerShell) when approved. Treat unsolicited \`/Launch\` PDFs as high risk.
- **\`/JavaScript\` / \`/JS\`:** Runs AcroJS inside the PDF viewer. Many legitimate enterprise tax/interactive forms use JS cleanly, so examine context rather than assuming malware immediately.
- **\`/OpenAction\` / \`/AA\`:** Automatically triggers an action on document open without extra clicks.
- **\`/EmbeddedFile\`:** Packages another file inside the PDF wrapper, which can hide secondary payloads.`,
    indicators: ['/Launch external command', '/OpenAction trigger', '/EmbeddedFile payload'],
    recommendations: [
      'Disable JavaScript execution in your PDF reader when viewing external files.',
      'Inspect suspicious documents in CyberShield File Safety Analyzer before opening.',
    ],
  },
  {
    id: 'secret-exposure',
    title: 'Handling Exposed API Keys, Tokens & Secrets',
    keywords: [/\bsecret/i, /\bapi\s*key/i, /\btoken\b/i, /\brotate\b/i, /\b\.env\b/i, /\bgit\s*history/i, /\bgitleaks/i],
    answer: `**Local Guidance — Credential Exposure Response**

1. **Revoke & Rotate Immediately:** Pattern-matched credentials committed or pasted externally should be rotated in the provider console first—pattern matching alone never proves whether an attacker has used them, nor should keys be probed directly.
2. **Distinguish Public vs. Private Config:** Client-side identifiers (like Firebase Web \`apiKey\` / \`authDomain\`) identify your project intentionally and rely on Firestore/Auth security rules; backend service keys, DB URIs, AWS \`AKIA...\`, Stripe \`sk_live_\`, or OpenAI/AI keys must stay strictly server-side.
3. **Purge Git History if Committed:** Deleting a secret in a newer commit leaves it intact in earlier commits. Use \`git filter-repo\` or BFG Repo Cleaner alongside key rotation.`,
    indicators: ['Private backend key vs public client config', 'Git history persistence risk'],
    recommendations: [
      'Revoke exposed private keys immediately and generate fresh credentials.',
      'Store server secrets in Cloud Functions Secrets Manager or `.env` files ignored by Git.',
    ],
  },
  {
    id: 'password-nist',
    title: 'NIST / OWASP Password & Passphrase Guidance',
    keywords: [/\bpassword/i, /\bpassphrase/i, /\bentropy\b/i, /\bnist\b/i, /\bowasp\b/i, /\bcracking\b/i],
    answer: `**Local Guidance — Modern Password Hygiene (NIST SP 800-63B & OWASP)**

- **Length Beats Arbitrary Complexity:** Long, unique multi-word passphrases (15–20+ characters) resist offline brute-force far better than an 8-character word with \`P@ssw0rd!\` substitutions.
- **Avoid Predictable Patterns:** Keyboard walks (\`qwerty\`), dates/years, repeated characters, and dictionary leetspeak (\`@\`, \`3\`, \`1\`) are cracked rapidly by rule-based GPU attacks.
- **No Reuse + MFA:** Never reuse passwords across accounts, store credentials in a password manager, and enable hardware keys or app-based MFA.`,
    indicators: ['Dictionary/leetspeak guessability', 'Short length vs long passphrase entropy'],
    recommendations: [
      'Generate 16–24 character random passwords or 4–5 random diceware words.',
      'Evaluate credentials locally in Password Health Checker (passwords never leave browser RAM).',
    ],
  },
  {
    id: 'upi-qr-safety',
    title: 'UPI Collect Scams & Malicious QR Code Protection',
    keywords: [/\bqr\b/i, /\bupi\b/i, /\bpin\b/i, /\bkyc\b/i, /\bdigital\s*arrest/i, /\bcashback\b/i],
    answer: `**Local Guidance — QR & UPI Payment Safety**

- **Golden Rule of UPI:** You **NEVER** need to scan a QR code or enter your UPI PIN to **receive** money, cashback, or a refund. Entering your UPI PIN always authorizes debiting funds from your account.
- **QR Sticker Tampering & Intent URIs:** Check physical payment QR signs for overlay stickers, verify the payee name and amount shown in your banking app, and treat \`intent://\` or prefilled SMS QR codes cautiously.
- **Urgent KYC / Utility / "Digital Arrest" Threats:** Legitimate banks, electricity boards, and law enforcement agencies do not threaten immediate disconnection or demand urgent video-call transfers.`,
    indicators: ['PIN request framed as cashback/refund', 'Unexpected KYC/utility urgency'],
    recommendations: [
      'Scan unknown QR images locally with CyberShield QR Safety Checker without opening links.',
      'Hang up and verify utility or bank alerts through your official provider app.',
    ],
  },
  {
    id: 'punycode-homoglyph',
    title: 'IDN Homoglyph & Mixed-Script Spoofing',
    keywords: [/\bpunycode\b/i, /\bhomoglyph\b/i, /\bidn\b/i, /\bcyrillic\b/i, /\bxn--/i],
    answer: `**Local Guidance — Internationalized Domain Name (IDN) Homoglyphs**

- **How It Works:** Visual lookalike characters from Cyrillic (\`а\`, \`о\`, \`е\`) or Greek alphabets mimic Latin letters. Browsers encode non-ASCII hostnames as Punycode starting with \`xn--\`.
- **Risk Signal:** Combining Latin and Cyrillic/Greek characters inside a single label strongly suggests intentional spoofing rather than authentic localized domains.
- **Defense:** Inspect decoded Punycode hosts carefully in URL Analyzer and use a password manager (which refuses to autofill on mismatched domains).`,
    indicators: ['Mixed Latin + Cyrillic/Greek script', 'Punycode xn-- encoding'],
    recommendations: [
      'Use a password manager to catch lookalike domains automatically.',
      'Verify any `xn--` host before entering credentials.',
    ],
  },
  {
    id: 'mfa-2fa',
    title: 'Multi-Factor Authentication (MFA) & Phishing Resistance',
    keywords: [/\bmfa\b/i, /\b2fa\b/i, /\bauthenticator\b/i, /\bpasskey\b/i, /\bfido/i, /\botp\b/i, /\bsim\s*swap/i],
    answer: `**Local Guidance — Multi-Factor Authentication Hierarchy**

- **Strongest (Phishing-Resistant):** Hardware security keys (FIDO2/WebAuthn) and device passkeys bind cryptographically to the exact origin domain, blocking lookalike phishing pages even if tricked.
- **Strong:** Authenticator apps (TOTP) or push prompts with number matching resist password dumps without relying on SMS networks.
- **Weakest:** SMS one-time codes remain exposed to SIM-swapping, SS7 interception, and social-engineered carrier resets.`,
    indicators: ['SMS SIM-swap exposure vs FIDO2 origin binding', 'Number-matching prevents MFA fatigue'],
    recommendations: [
      'Upgrade high-value email, financial, and cloud accounts from SMS 2FA to an authenticator app or passkey.',
      'Save recovery backup codes offline outside compromised email accounts.',
    ],
  },
  {
    id: 'ransomware-malware',
    title: 'Ransomware, Suspicious Executables & Containment',
    keywords: [/\bransomware\b/i, /\bmalware\b/i, /\btrojan\b/i, /\bspyware\b/i, /\bvirus\b/i, /\b\.exe\b/i, /\binfected\b/i],
    answer: `**Local Guidance — Suspicious File & Ransomware Containment**

1. **Disconnect Before Cleanup:** If active infection or ransomware behavior is suspected, disconnect Wi-Fi/Ethernet immediately to halt lateral spread and data exfiltration.
2. **Preserve Forensic Evidence:** Do not delete encrypted files or pay ransoms—check clean offline backups and official decryptor repositories (e.g., No More Ransom).
3. **Check Hashes Locally First:** Drop suspicious downloads into CyberShield File Safety Analyzer to compute a local SHA-256 checksum and check magic bytes without uploading raw files.`,
    indicators: ['Executable header mismatch', 'Lateral network propagation risk', 'Immutable 3-2-1 backup dependency'],
    recommendations: [
      'Keep offline, versioned backups isolated from daily drive mappings.',
      'Quarantine unverified binaries and verify SHA-256 checksums before execution.',
    ],
  },
  {
    id: 'email-auth',
    title: 'Email Authentication: SPF, DKIM & DMARC Spoofing Defense',
    keywords: [/\bspf\b/i, /\bdkim\b/i, /\bdmarc\b/i, /\bspoof/i, /\bemail\s*header/i, /\bsender\b/i],
    answer: `**Local Guidance — Understanding SPF, DKIM & DMARC**

- **SPF:** Publishes authorized sending IP ranges for the envelope domain.
- **DKIM:** Adds a cryptographic signature proving headers/body were signed by the sender's domain key and unaltered in transit.
- **DMARC:** Enforces alignment between the visible \`From:\` header and SPF/DKIM results (\`p=reject\` or \`p=quarantine\`). Even authenticated bulk senders can still be compromised—inspect urgency and URLs too.`,
    indicators: ['Visible From header vs envelope domain alignment', 'Social engineering even from compromised accounts'],
    recommendations: [
      'Paste suspicious email bodies into CyberShield Phishing Detector for local social-engineering checks.',
      'Verify urgent wire, invoice, or credential requests out-of-band by phone or official portal.',
    ],
  },
  {
    id: 'web-vulnerabilities',
    title: 'Common Web Risks: XSS, SQL Injection & Session Protection',
    keywords: [/\bxss\b/i, /\bsqli\b/i, /\bsql\s*injection/i, /\bcsrf\b/i, /\bsession/i, /\bcookie\b/i],
    answer: `**Local Guidance — Core Web Security Defenses**

- **XSS (Cross-Site Scripting):** Untrusted input rendered as executable HTML/JS—mitigate with context-aware escaping/encoding, strict Content Security Policy (CSP), and \`HttpOnly\` session cookies.
- **SQL Injection:** Untrusted strings concatenated into queries—mitigate strictly using parameterized queries / prepared statements and least-privilege DB roles.
- **CSRF & Session Theft:** Use \`SameSite\` cookies, anti-CSRF tokens, and short-lived session credentials.`,
    indicators: ['Unescaped user input execution', 'Dynamic query string concatenation'],
    recommendations: [
      'Always use parameterized database queries and sanitize HTML output.',
      'Protect session cookies with Secure, HttpOnly, and SameSite attributes.',
    ],
  },
  {
    id: 'network-wifi-vpn',
    title: 'Public Wi-Fi, VPNs & Transport Protection',
    keywords: [/\bwifi\b/i, /\bwi-fi\b/i, /\bvpn\b/i, /\bpublic\s*network/i, /\bmitm\b/i, /\bdns\b/i, /\bhotspot\b/i],
    answer: `**Local Guidance — Untrusted Networks & Transport Safety**

- **Untrusted Wi-Fi Risk:** Open hotspots allow local attackers to run ARP/DNS spoofing or inspect unencrypted traffic.
- **Layered Defense:** Confirm HTTPS for every login, use a reputable VPN on untrusted public networks, turn off auto-join on open SSIDs, and prefer cellular hotspot for sensitive banking tasks.`,
    indicators: ['Unencrypted Wi-Fi eavesdropping', 'Captive portal / evil-twin SSID spoofing'],
    recommendations: [
      'Avoid sensitive logins on unverified public Wi-Fi without HTTPS and a trusted VPN.',
      'Inspect captive-portal or Wi-Fi QR codes locally in QR Safety Checker before connecting.',
    ],
  },
  {
    id: 'cyber-capabilities-help',
    title: 'CyberShield Capabilities & Assistant Scope',
    keywords: [
      /^(hi|hello|hey|greetings|good\s*(morning|afternoon|evening))\b/i,
      /\bwhat\s+can\s+you\s+do\b/i,
      /\bhelp\b/i,
      /\bhow\s+does\s+cybershield\s+work\b/i,
      /\bcapabilities\b/i,
    ],
    answer: `**Local Guidance — CyberShield Security Operations Scope**

CyberShield operates on an **AI-Assisted, Not AI-Dependent** model. All seven inspection tools run deterministically in your browser even offline:
1. **URL Safety Analyzer** & **Phishing Detector** — inspect apex domains, Punycode lookalikes, and coercion triggers.
2. **QR Safety Checker** & **File Safety Analyzer** — decode UPI/Wi-Fi QR payloads and verify file magic bytes + SHA-256 locally.
3. **Password Health Checker**, **Password Generator**, and **API Key & Secret Detector** — evaluate guessability and scan configs in RAM without uploading raw passwords or private keys.

You can attach any eligible scan report from **Security Reports** or ask specific questions about phishing, HTTPS, MFA, PDF threats, passwords, or exposed secrets.`,
    indicators: ['7 local deterministic detectors active', 'Raw passwords and secrets remain in browser memory'],
    recommendations: [
      'Open Security Hub to run a quick URL, message, QR, file, password, or secret inspection.',
      'Attach an eligible scan in ShieldAI to review structural findings step-by-step.',
    ],
  },
];

export function findLocalSecurityGuidance(question: string): LocalGuidanceEntry | null {
  const q = question.trim();
  if (!q) return null;

  let best: { entry: LocalGuidanceEntry; score: number } | null = null;
  for (const entry of LOCAL_SECURITY_KB) {
    let score = 0;
    for (const re of entry.keywords) {
      if (re.test(q)) {
        score += 1;
      }
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { entry, score };
    }
  }
  return best?.entry ?? null;
}
