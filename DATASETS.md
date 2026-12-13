# CyberShield Datasets, Rule Sources & Open-Source Attributions

CyberShield operates on an **AI-Assisted, Not AI-Dependent** security architecture. Every deterministic and heuristic finding relies on locally executed parsers, versioned rule collections, and curated open-source datasets or dictionaries documented below.

---

## 1. Installed Open-Source Libraries & Local Datasets

| Component | Package / Source | Purpose in CyberShield | License | Privacy / Runtime Execution |
|---|---|---|---|---|
| **Password Guessability & Dictionaries** | `@zxcvbn-ts/core`, `@zxcvbn-ts/language-common`, `@zxcvbn-ts/language-en` | Pattern matching across common passwords, dictionary words, keyboard adjacency graphs, dates, l33tspeak substitutions, repetition, and passphrase structure. | MIT | Runs 100% in browser RAM. Raw passwords never leave the client. |
| **Public Suffix List (PSL)** | `tldts` (Mozilla Public Suffix List-derived parser) | Accurate extraction of registered apex domains, subdomains, multi-part TLDs (`.co.uk`, `.com.au`), and ICANN suffix checks for URL and `.eml` anchor inspection. | MIT | Bundled statically inside the frontend module; zero external queries required. |
| **ZIP / OOXML Archive Unpacking** | `fflate` | Streaming-safe central header inspection and bounded decompression (`MAX_ENTRIES = 250`, `MAX_UNCOMPRESSED_BYTES = 50 MB`, ratio guard `100x`) for `.zip`, `.docx`, `.xlsx`, `.pptx`, `.jar`, and `.apk` files. | MIT | Runs 100% in browser RAM. Archive bytes are never transmitted to backend services. |
| **Optical QR Decoding** | `jsqr` | Local pixel decoding for uploaded QR images and live camera video frames. | Apache-2.0 | Runs 100% locally in Canvas/ImageData without third-party scanning endpoints. |

---

## 2. Rule Collections & Inspired Signatures

| Rule Collection | Module Path | Version | Scope & Inspiration |
|---|---|---|---|
| **URL Structural & Impersonation Rules** | `src/services/securityEngine/rules/url/urlRules.ts` | `2.1.0` | PSL boundaries, IP/SSRF address detection, non-standard ports, URL shorteners, Levenshtein brand typosquatting, mixed-script Cyrillic/Greek homoglyphs, Punycode IDNs, open-redirect query parameters, and URL credential sanitization. |
| **Phishing & `.eml` Header Rules** | `src/services/securityEngine/rules/phishing/phishingRules.ts`, `emlParser.ts` | `2.1.0` | Credential/OTP/PIN harvesting, artificial urgency, wire/gift-card coercion, raw `.eml` `From`/`Reply-To`/`Return-Path` mismatch, HTML anchor `href` spoofing, security-awareness disambiguation, and Indian UPI/KYC/utility/digital-arrest lures. |
| **API Key & Secret Exposure Rules** | `src/services/securityEngine/rules/secrets/secretRules.ts` | `2.1.0` | Quoted/unquoted `.env`, JSON/YAML, JS/TS credential assignments, PEM blocks, database URIs, JWTs, AWS access-key/secret pair correlation, public Firebase web config distinction, and Gitleaks/detect-secrets-aligned provider signatures (MIT-compatible regex patterns). |
| **QR Payload Rules** | `src/services/securityEngine/qrScanner.ts` | `2.1.0` | Classifies 11 payload schemas (`url`, `upi`, `wifi`, `sms`, `email`, `tel`, `vcard`, `crypto`, `deep-link`, `text`, `unknown`) without auto-opening links or revealing Wi-Fi passphrases. |
| **Static File & Container Rules** | `src/services/securityEngine/fileAnalyzer.ts` | `2.1.0` | Magic-byte checks, disguised executables, double extensions, Unicode RTLO/Bidi filename spoofing, PDF `/Launch`/`/JS`/`/OpenAction`/`/EmbeddedFile`, OOXML `vbaProject.bin` & `TargetMode="External"` checks, and encrypted/zip-bomb container flags. |

---

## 3. External Reputation & Domain Intelligence Endpoints

All external calls execute exclusively through authenticated Firebase Cloud Functions proxies (`functions/src/`) and sanitize URL credentials/query tokens before leaving the workspace:

- **VirusTotal v3 API** (`url.ts`, `qr.ts`, `file.ts`): Optional URL reputation and **SHA-256 hash-only** file lookups via backend `VIRUSTOTAL_API_KEY`. Raw files, passwords, and secrets are never uploaded. Subject to caller's VirusTotal API plan terms and quotas.
- **Google Public DNS-over-HTTPS (`dns.google/resolve`)** (`utils/urlIntel.ts`): Server-side A-record resolution check protected against SSRF (private/RFC 1918, loopback, CGNAT, and DNS-rebinding private IPs halt further external lookups).
- **RDAP Domain Registration (`rdap.org/domain/...`)** (`utils/urlIntel.ts`): Queries public registrar and domain registration date metadata over HTTPS with strict timeouts (`3.5s`) and `redirect: 'error'`. Fails gracefully when TLDs omit public RDAP records.

---

## 4. Maintenance & Dataset Limitations

- Local `.zxcvbn-ts` dictionaries and `tldts` PSL snapshots update on dependency upgrades (`npm update`).
- Curated synthetic benchmark suites (`src/test/benchmarkEvaluation.test.ts`) evaluate rule precision and false-positive balance across representative inputs; static rules never guarantee zero-day malware or real-time compromised-credential detection.
- Credential pattern matches strictly report `Unverified (Pattern Match Only — Never Probed)`—CyberShield never attempts live API authentication against user-supplied secrets.
