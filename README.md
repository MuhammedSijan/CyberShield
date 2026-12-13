# CyberShield

An evidence-based cybersecurity web platform built with React, TypeScript, Vite, Tailwind CSS, and Firebase.

CyberShield runs deterministic client-side security inspections first, optionally enriches URL and SHA-256 file hash checks with VirusTotal reputation lookups via Firebase Cloud Functions, and uses Google Gemini via secured backend proxies to explain findings without overriding deterministic risk assessments.

**Core principle:** AI-Assisted, Not AI-Dependent.

---

## Core Destinations

1. **Security Hub** (`/hub`) — Central dashboard with tool access, real scan counts, risk distribution, recent activity, and recent findings.
2. **URL Safety Analyzer** (`/url-analyzer`) — Structural URL parsing, deceptive subdomains, IDN punycode, direct IPs, embedded credentials, redirect parameters, and VirusTotal reputation checks.
3. **Phishing & Scam Detector** (`/phishing-detector`) — Linguistic/regex analysis for credential harvesting, urgency coercion, payment scams, brand impersonation, and embedded risky URLs.
4. **QR Code Safety Checker** (`/qr-scanner`) — Local optical QR decoding (`jsQR`) from uploaded images or camera feed, passing decoded URLs to the URL engine without auto-opening destinations.
5. **File Safety Analyzer** (`/file-analyzer`) — Local SHA-256 hashing (Web Crypto API), magic-byte inspection, MIME mismatch detection, double-extension checks, PDF structural token inspection, and hash-only VirusTotal lookup.
6. **Password Health Checker** (`/password-checker`) — Client-side length, character diversity, entropy, dictionary/l33tspeak, keyboard-walk, and year-pattern checks. Raw passwords never leave the browser.
7. **Secure Password Generator** (`/password-generator`) — Cryptographically random password generation via `crypto.getRandomValues()` with visibility controls and strength feedback. Never stored.
8. **API Key & Secret Detector** (`/secret-detector`) — Local regex detection for exposed API keys, tokens, private keys, database URIs, and credential assignments with strict masking and line/column locations. Never sent to Gemini or saved raw.
9. **ShieldAI** (`/shield-ai`) — Gemini-assisted security analyst grounded in selected scan reports and cybersecurity best practices.
10. **Security Reports & History** (`/reports`) — Searchable, filterable Firestore-backed scan history with detailed evidence views, limitation notices, and PDF export.

*(Profile and Settings are accessible from the user menu.)*

---

## Prerequisites

- **Node.js** v20+ and **npm** v10+
- **Firebase CLI** (for emulators & deployment):
  ```bash
  npm install -g firebase-tools
  ```
- A Firebase project with **Authentication** (Email/Password, Google, and optionally Anonymous), **Cloud Firestore**, **Cloud Functions**, and **Firebase Hosting** enabled.

---

## Local Setup

### 1. Install Dependencies

```bash
npm install
npm --prefix functions install
```

### 2. Configure Frontend Environment (`.env`)

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Fill in your Firebase Web App credentials (`VITE_FIREBASE_*`).
- Never place `GEMINI_API_KEY` or `VIRUSTOTAL_API_KEY` in `.env` or any `VITE_*` variable.
- Leave `VITE_RECAPTCHA_SITE_KEY` empty unless you have configured Firebase App Check with reCAPTCHA v3.
- Set `VITE_USE_FIREBASE_EMULATOR=true` if testing Cloud Functions locally with the Firebase Emulator Suite.

### 3. Configure Backend Secrets (`functions/.env`)

For local emulator runs, copy `functions/.env.example` to `functions/.env`:

```bash
cp functions/.env.example functions/.env
```

Add:
```env
GEMINI_API_KEY=your_google_gemini_api_key
VIRUSTOTAL_API_KEY=your_virustotal_v3_api_key
ENFORCE_APP_CHECK=false
```

For production Cloud Functions, set secrets using Firebase CLI:
```bash
firebase functions:secrets:set GEMINI_API_KEY
firebase functions:secrets:set VIRUSTOTAL_API_KEY
```

---

## Running Locally

### Frontend Only (Local Deterministic Engines + Live Firebase Auth/Firestore)

```bash
npm run dev
```

### With Firebase Emulators (Functions / Firestore / Auth)

1. Build Cloud Functions:
   ```bash
   npm --prefix functions run build
   ```
2. Start emulators:
   ```bash
   firebase emulators:start --only functions,firestore,auth
   ```
3. Ensure `VITE_USE_FIREBASE_EMULATOR=true` in `.env` when running `npm run dev` to route callable functions to `127.0.0.1:5001`.

---

## Firebase Console Configuration Checklist

1. **Authentication -> Sign-in method**:
   - Enable **Email/Password**.
   - Enable **Google** and select a project support email.
   - Optionally enable **Anonymous** if you want Guest mode available.
2. **Authentication -> Settings -> Authorized domains**:
   - Ensure `localhost`, `127.0.0.1`, and your Firebase Hosting domains (`<project-id>.web.app`, `<project-id>.firebaseapp.com`) are listed.
3. **Cloud Firestore**:
   - Create Firestore database and deploy `firestore.rules`.
4. **App Check (Optional / Recommended for Production)**:
   - Register your web app with reCAPTCHA v3 in Firebase Console -> App Check.
   - Set `VITE_RECAPTCHA_SITE_KEY` in `.env` and `ENFORCE_APP_CHECK=true` in Functions config before enforcing App Check.

---

## Verification & Testing Commands

```bash
# Run Vitest unit tests
npm test

# Lint frontend & functions
npm run lint

# Type-check & build frontend production bundle
npm run build

# Type-check & build Firebase Cloud Functions
npm --prefix functions run build
```

---

## Deployment

1. Build frontend & functions:
   ```bash
   npm run build
   npm --prefix functions run build
   ```
2. Deploy Firestore rules, Cloud Functions, and Hosting:
   ```bash
   firebase deploy --only firestore:rules,functions,hosting
   ```
