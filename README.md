# CyberShield — Evidence-Based Cybersecurity Operations Platform

CyberShield is an integrated, browser-first cybersecurity platform built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Framer Motion**, **Firebase Authentication**, **Cloud Firestore**, **Firebase Cloud Functions**, **VirusTotal**, and **ShieldAI**.

**Core Principle:** **AI-Assisted, Not AI-Dependent.**

Every primary inspection executes deterministically inside the browser first (with zero external leakage of passwords, raw secrets, or file bytes). External VirusTotal and DNS/RDAP lookups execute through SSRF-guarded Firebase Cloud Functions proxies, while ShieldAI serves purely as an optional explanation and guidance layer backed by a local offline cybersecurity knowledge base during backend outages.

---

## Architecture Overview

```text
Browser Security Engines (Local-First)
 ├── URL Safety Analyzer ─────────> Rule Engine v2.1 + tldts PSL + Homoglyph/Typosquat checks
 ├── Phishing & Scam Detector ────> Linguistic Correlation + .eml Header/HTML Anchor Parser
 ├── QR Code Safety Checker ──────> jsQR Local Decode (11 Payload Types, Never Auto-Opens)
 ├── File Safety Analyzer ────────> Web Crypto SHA-256 + Magic Bytes + PDF + fflate OOXML/ZIP
 ├── Password Health Checker ─────> zxcvbn-ts Guessability + NIST/OWASP Passphrase Evaluation
 ├── Secure Password Generator ───> Rejection-Sampled CSPRNG + zxcvbn-ts Verification
 └── API Key & Secret Detector ───> Multi-Format Scanner + Pair Correlation + Masked Reporting
          │
          ▼  (Optional / Non-Sensitive Telemetry Only)
Firebase Cloud Functions (`functions/src/`)
 ├── analyzeUrlProxy / analyzeQrProxy ──> SSRF-Guarded DoH + RDAP + VirusTotal + ShieldAI
 ├── analyzeFileProxy ──────────────────> SHA-256 Hash Lookup (Never File Bytes) + ShieldAI
 ├── shieldAssistantProxy ──────────────> Context-Grounded Security Assistant (Offline KB Fallback)
 └── analyzePhishingProxy / advisoryProxy / explainPasswordProxy (Metadata Only)
```

For full library, license, rule versioning, and external dataset details, see [`DATASETS.md`](./DATASETS.md). For step-by-step API registration, Firebase secrets, and provider architecture details, see [`docs/API_INTEGRATION_GUIDE.md`](./docs/API_INTEGRATION_GUIDE.md).

---

## Security Modules

1. **Security Hub (`/hub`)** — Monochrome orbital operations console displaying separated statistics from Cloud Firestore: threat scans, inconclusive/failed audits, password hygiene audits, secret exposure checks, and recent flagged findings.
2. **URL Safety Analyzer (`/url-analyzer`)** — Parses PSL boundaries (`tldts`), protocol schemes, numeric/SSRF IPs, deceptive subdomains, brand typosquatting, mixed-script Cyrillic/Greek homoglyphs, Punycode, and open-redirect parameters; optionally queries SSRF-protected DNS/RDAP metadata and VirusTotal.
3. **Phishing & Scam Detector (`/phishing-detector`)** — Analyzes SMS, chat messages, and raw `.eml` MIME emails (`From`/`Reply-To`/`Return-Path` mismatches, `<a href>` link mismatches, attachment warnings), disambiguating defensive security-awareness notices from credential/OTP/UPI lures.
4. **QR Code Safety Checker (`/qr-scanner`)** — Decodes QR images and camera streams locally via `jsQR`, classifying `url`, `upi`, `wifi` (passphrase redacted), `sms`, `email`, `tel`, `vcard`, `crypto`, `deep-link`, `text`, and `unknown` payloads without opening links or payments automatically.
5. **File Safety Analyzer (`/file-analyzer`)** — Computes Web Crypto SHA-256 hashes, verifies magic bytes, detects Unicode RTLO filenames and double extensions, parses PDF `/Launch`/`/JS`/`/OpenAction`/`/EmbeddedFile`, and performs bounded `fflate` ZIP/OOXML container inspection for VBA macros (`vbaProject.bin`), external relationships (`TargetMode="External"`), nested archives, encryption flags, and zip-bomb anomalies.
6. **Password Health Checker (`/password-checker`)** — Dedicated strength classification (`Very Weak` to `Very Strong`) via `@zxcvbn-ts` without classifying weak passwords as malicious threats. Displays guessability (`log10`), NIST length checks, passphrase tolerance, scenario-based crack estimates, and zero external secret transmission.
7. **Secure Password Generator (`/password-generator`)** — Bias-free `crypto.getRandomValues()` passkey generation validated via the same `@zxcvbn-ts` estimator.
8. **API Key & Secret Detector (`/secret-detector`)** — Inspects pasted code/text or uploaded `.env`/JSON/YAML config files for unquoted & quoted assignments, provider signatures, PEM blocks, database URIs, AWS credential pairs, and Firebase public config vs. private credentials. Never probes external APIs (`Unverified — Pattern Match Only`).
9. **ShieldAI (`/shield-ai` & Floating Drawer)** — Context-grounded security assistant wired to Firebase Cloud Functions with bounded transient retries and a local offline cybersecurity Knowledge Base (`Local Guidance`) when disconnected.
10. **Security Reports & History (`/reports`)** — Filterable Firestore investigation history distinguishing threat classifications from password health and secret exposure records, plus sanitized printable PDF dossier export.

*(Profile and Account Settings are accessible via the authenticated user menu.)*

---

## Privacy & Security Guarantees

- **Consent-First External Enrichment:** Local deterministic analysis always completes first inside the browser. External lookups (VirusTotal URL/hash reputation, DoH/RDAP metadata, or redacted ShieldAI explanations) only execute when you explicitly click authorize on the on-page `ExternalProcessingConsent` gate.
- **No Automatic Public URL Submission:** Unknown URLs (`404` on VirusTotal `GET`) are never automatically submitted to VirusTotal's public `/urls` queue without a separate explicit user confirmation, and domain-host-only checks are available when inspecting sensitive URLs.
- **Zero Raw Credential Persistence:** Passwords are evaluated solely in browser memory; password audit history omits prefixes/suffixes (`<N>-character password evaluation (<StrengthLabel>)`). Exposed API secrets are masked immediately (`show first/last characters only`), never uploaded to Firestore or AI services, and never verified via live API authentication attempts.
- **Message PII Redaction:** Before optional ShieldAI phishing explanations, emails, phone numbers, OTP/PIN codes, bank/card digit groups, embedded URL credentials/tokens, and API secret prefixes are automatically redacted on the client and displayed in a preview.
- **No Unverified Claims:** Static file scans clearly document that browser-based inspection is not full dynamic sandbox detonation or endpoint antivirus coverage. Plain-text message inspection notes that SPF/DKIM/DMARC records cannot be verified locally without server-side cryptographic validation.
- **SSRF Protection:** Outbound server DNS/RDAP/VirusTotal lookups strip URL userinfo, `#fragment`, sensitive query keys, and token path segments, and block loopback, RFC 1918, CGNAT, link-local metadata (`169.254.169.254`), `.local`/`.internal` hosts, redirects, and private DNS-rebinding A-records.

---

## Authentication Architecture & Firebase Console Checklist

CyberShield uses Firebase Authentication as the single identity source of truth across Email/Password, Google OAuth (`signInWithPopup` with `auth/popup-blocked` redirect fallback + mutex lock preventing duplicate popups or race conditions with `onAuthStateChanged`), and optional Anonymous Guest sessions:

- `src/firebase/firebase.ts` exports `firebaseStatus` diagnostics (distinguishing unconfigured/placeholder `.env` keys, emulator mode covering Auth `:9099` / Firestore `:8080` / Functions `:5001`, and production mode).
- Firestore profile sync failures degrade gracefully (`profileSyncWarning`) without blocking authenticated users from reaching `/hub`.
- `AuthGuard` enforces protected routes cleanly and sanitizes return paths strictly to internal routes.

### Firebase Console Configuration Checklist

1. **Authentication -> Sign-in method**: Enable **Email/Password**, **Google** (configure Support Email + OAuth client), and optionally **Anonymous**.
2. **Authentication -> Settings -> Authorized domains**: Ensure `localhost`, `127.0.0.1`, `<project-id>.web.app`, and `<project-id>.firebaseapp.com` are authorized.
3. **Cloud Firestore**: Deploy `firestore.rules`.
4. **Cloud Functions Secrets**: Configure `GEMINI_API_KEY` and `VIRUSTOTAL_API_KEY` via `firebase functions:secrets:set` (never inside frontend `VITE_*` variables).
5. **App Check (Optional for Production)**: Register web app with reCAPTCHA v3, set `VITE_RECAPTCHA_SITE_KEY` in `.env`, and set `ENFORCE_APP_CHECK=true` in Cloud Functions config.

---

## Curated Benchmark Metrics (`src/test/benchmarkEvaluation.test.ts`)

Measured locally across CyberShield's curated labeled evaluation datasets (`42` total cases covering benign/legitimate controls and realistic malicious/edge-case payloads):

| Engine | Dataset Cases | Precision | Recall | FPR | F1 |
|---|---:|---:|---:|---:|---:|
| URL Safety Analyzer | 12 (6 benign, 6 risky) | 1.000 | 1.000 | 0.000 | 1.000 |
| Phishing & Scam Detector | 12 (6 benign/awareness, 6 scam) | 1.000 | 1.000 | 0.000 | 1.000 |
| API Key & Secret Detector | 10 (5 placeholder/public, 5 secret) | 1.000 | 1.000 | 0.000 | 1.000 |
| Password Health Checker | 8 (4 weak, 4 strong/passphrase) | 1.000 | 1.000 | 0.000 | 1.000 |

*Note: These figures reflect internal curated regression benchmarks rather than universal real-world detection rates.*

---

## Prerequisites & Local Setup

- **Node.js** v20+ and **npm** v10+
- **Firebase CLI**: `npm install -g firebase-tools`
- A Firebase project with **Authentication** (Email/Password, Google, optional Anonymous), **Cloud Firestore**, **Cloud Functions**, and **Firebase Hosting**.

### 1. Install Dependencies

```bash
npm install
npm --prefix functions install
```

### 2. Configure Environment Files

Copy `.env.example` to `.env` for Firebase Web App client config (`VITE_FIREBASE_*`). Never put AI provider or VirusTotal secrets inside `VITE_*` variables.

Copy `functions/.env.example` to `functions/.env` for local emulator testing:

```env
GEMINI_API_KEY=your_ai_provider_api_key
VIRUSTOTAL_API_KEY=your_virustotal_v3_api_key
ENFORCE_APP_CHECK=false
```

For production Cloud Functions deployment:

```bash
firebase functions:secrets:set GEMINI_API_KEY
firebase functions:secrets:set VIRUSTOTAL_API_KEY
```

### 3. Run Locally

```bash
# Frontend dev server (connects to live Firebase Auth/Firestore, or emulator if VITE_USE_FIREBASE_EMULATOR=true)
npm run dev

# Build and start local Firebase Emulators
npm --prefix functions run build
firebase emulators:start --only functions,firestore,auth
```

---

## Known Limitations & Phase B Roadmap

- **Firestore Dashboard Query Window:** `SecurityHub` loads up to the most recent 100 scan records (`limit(100)`) from Firestore; historical distribution charts reflect that loaded window rather than an unbounded server-side counter.
- **No Unattended Dynamic Malware Sandboxing:** Browser-side file inspection verifies SHA-256 checksums, magic headers, PDF keywords, and OOXML/ZIP entries statically without executing binaries in a sandbox VM.
- **Password Auditing & Privacy:** Passwords are evaluated locally using `@zxcvbn-ts` and stored only as length and classification summaries; optional ShieldAI coaching sends anonymous numeric/boolean metrics only when explicitly authorized.
- **Planned Next Phases:** Server-side Firestore aggregation counters, optional VirusTotal/Cloud Functions emulator CI workflows, and end-to-end Playwright browser tests.

---

## Verification & Deployment Commands

```bash
# Run full Vitest suite (unit + benchmark evaluation tests)
npm test -- --run

# Lint frontend
npm run lint

# Type-check & build frontend production bundle
npm run build

# Type-check & build Firebase Cloud Functions
npm --prefix functions run build

# Deploy to Firebase
firebase deploy --only firestore:rules,functions,hosting
```
