# CyberShield — Multi-Provider API Integration Guide

This guide covers every external threat-intelligence, DNS/RDAP, password k-anonymity, and AI explanation provider defined in CyberShield's centralized registry (`functions/src/providers/registry.ts` and `src/services/securityEngine/pwnedPasswords.ts`).

**Architectural Rule:** CyberShield is **local-first** and **AI-assisted, not AI-dependent**. Every core analyzer runs deterministically without any API keys. Unconfigured optional providers report `not_configured` and never fake clean verdicts.

---

## Tooling & Billing Prerequisites

- Installed Firebase Functions SDK (`functions/package.json`): `firebase-functions` `^6.0.1`, `firebase-admin` `^12.0.0`, `@google/genai`, Node `20`.
- **Firebase Billing Note:** Cloud Functions v2 (`us-central1`) backed by Cloud Run / Artifact Registry and Google Cloud Secret Manager (`firebase functions:secrets:set`) require a Firebase project on the **Blaze (pay-as-you-go)** plan for cloud deployment. Local emulation (`firebase emulators:start`) and browser-only k-anonymity (`Pwned Passwords`) work locally without deploying paid cloud resources.
- Primary secrets bound directly on exported `onCall` functions (`secrets: ["GEMINI_API_KEY", "VIRUSTOTAL_API_KEY"]`): `GEMINI_API_KEY` and `VIRUSTOTAL_API_KEY`.
- Optional expansion provider credentials use `readProviderSecret()` (`process.env.<SECRET_NAME>`) so `firebase deploy --only functions` does not fail when optional keys are unset. After creating an optional key in Cloud Secret Manager, bind it inside the corresponding `onCall({ secrets: [...] })` options (or Cloud Run service environment variables).

---

## Provider Reference Matrix

### 1. VirusTotal v3
1. **Provider name:** VirusTotal v3
2. **Purpose:** Multi-engine URL reputation lookup (cache-first GET; opt-in POST) and SHA-256 file hash lookup.
3. **Supported CyberShield tools:** URL Analyzer, QR Safety Checker (URL payloads), File Safety Analyzer, Unified Threat Investigation.
4. **Official registration page:** https://www.virustotal.com/gui/join-us
5. **Account requirements:** Free VirusTotal Community account (non-commercial) or Enterprise account.
6. **Current access requirements:** API key passed in `x-apikey` HTTP header.
7. **Free-tier or billing considerations:** Standard Public API limits: 4 requests/min, 500 requests/day, non-commercial use only.
8. **API key creation procedure:** Sign in to VirusTotal -> click Profile Avatar -> **API Key** -> copy personal key.
9. **Exact secret name:** `VIRUSTOTAL_API_KEY`
10. **Exact Firebase CLI configuration command:** `firebase functions:secrets:set VIRUSTOTAL_API_KEY`
11. **Required function configuration:** Bound via `virusTotalApiKeySecret` / `"VIRUSTOTAL_API_KEY"` in `analyzeUrlProxy`, `analyzeQrProxy`, `analyzeFileProxy`, `analyzeUnifiedThreatProxy`.
12. **Required deployment steps:** `npm --prefix functions run build && firebase deploy --only functions`
13. **Local testing instructions:** Add `VIRUSTOTAL_API_KEY=...` to `functions/.env`, run `npm --prefix functions run serve`.
14. **Expected successful response:** `{ vtResult: { success: true, status: "completed" | "not-found", maliciousCount, totalEngines, ... } }`.
15. **Common configuration errors:** Missing secret (`status: "unavailable"`), `429` quota exceeded (`rate limit reached`), or unverified automatic submissions (blocked by `allowSubmitIfNotFound=false`).
16. **Rate-limit considerations:** Avoid repeated identical queries; responses cached server-side (`cacheTtlSeconds: 600`).
17. **Privacy considerations:** Never submits raw file bytes; `404` URLs require explicit secondary user opt-in before `POST /urls`; URL credentials/fragments/tokens stripped prior to hashing.
18. **How to disable the provider:** Set `CYBERSHIELD_DISABLE_VIRUSTOTAL=true` in Functions env.
19. **How to rotate credentials:** Regenerate API key in VirusTotal -> re-run `firebase functions:secrets:set VIRUSTOTAL_API_KEY` -> redeploy affected functions.
20. **Actual implementation status:** Implemented (`functions/src/utils/vt.ts`, `functions/src/providers/adapters.ts`); live API connectivity requires secret provisioned in target project.

---

### 2. Google Safe Browsing API v4
1. **Provider name:** Google Safe Browsing Lookup API v4
2. **Purpose:** Checks sanitized URLs against `MALWARE`, `SOCIAL_ENGINEERING`, `UNWANTED_SOFTWARE`, and `POTENTIALLY_HARMFUL_APPLICATION` lists.
3. **Supported CyberShield tools:** URL Analyzer, QR Safety Checker (URLs), Phishing Detector extracted URLs, Unified Threat Investigation.
4. **Official registration page:** https://developers.google.com/safe-browsing/v4/get-started
5. **Account requirements:** Google Cloud project with Safe Browsing API enabled.
6. **Current access requirements:** API key (`POST https://safebrowsing.googleapis.com/v4/threatMatches:find?key=...`).
7. **Free-tier or billing considerations:** Free for non-commercial use up to daily quota; commercial deployments must migrate to **Google Web Risk** (`https://cloud.google.com/web-risk`).
8. **API key creation procedure:** Enable *Safe Browsing API* in Google Cloud Console -> *APIs & Services -> Credentials -> Create API Key* (restrict key to Safe Browsing API).
9. **Exact secret name:** `GOOGLE_SAFE_BROWSING_API_KEY`
10. **Exact Firebase CLI configuration command:** `firebase functions:secrets:set GOOGLE_SAFE_BROWSING_API_KEY`
11. **Required function configuration:** Set in Cloud Run env / add `"GOOGLE_SAFE_BROWSING_API_KEY"` to `secrets` array in `url.ts`, `qr.ts`, `phishing.ts`, `unified.ts`.
12. **Required deployment steps:** `npm --prefix functions run build && firebase deploy --only functions`
13. **Local testing instructions:** Add `GOOGLE_SAFE_BROWSING_API_KEY=...` to `functions/.env`.
14. **Expected successful response:** `{ status: "no_known_threat" }` or `{ status: "known_malicious", details: { matches: [...] } }`.
15. **Common configuration errors:** Safe Browsing API not enabled on the GCP project (`HTTP 403`), or missing billing/quota exceedance (`HTTP 429`).
16. **Rate-limit considerations:** Responses cached 300 seconds in memory (`cacheTtlSeconds: 300`).
17. **Privacy considerations:** Only sanitized URLs under user consent are queried; absence from lists never claims a site is safe. Attribution note preserved in registry.
18. **How to disable:** `CYBERSHIELD_DISABLE_SAFE_BROWSING=true`
19. **How to rotate credentials:** Issue replacement API key in GCP Credentials, update secret, redeploy, then delete old key.
20. **Actual implementation status:** Implemented (`checkGoogleSafeBrowsing`); awaits optional `GOOGLE_SAFE_BROWSING_API_KEY` provisioning.

---

### 3. abuse.ch URLhaus
1. **Provider name:** abuse.ch URLhaus
2. **Purpose:** Checks sanitized URLs (`POST /v1/url/`) and SHA-256 hashes (`POST /v1/payload/`) for active malware distribution.
3. **Supported CyberShield tools:** URL Analyzer, QR Checker, File Safety Analyzer, Phishing Detector extracted URLs, Unified Threat Investigation.
4. **Official registration page:** https://auth.abuse.ch/ & docs https://urlhaus.abuse.ch/api/
5. **Account requirements:** Free abuse.ch Authentication Portal account.
6. **Current access requirements:** `Auth-Key` HTTP header required (`https://urlhaus-api.abuse.ch/v1/`).
7. **Free-tier or billing considerations:** Free for community/non-commercial defensive tooling; bulk feeds subject to fair-use terms.
8. **API key creation procedure:** Sign in to https://auth.abuse.ch/ -> generate Auth-Key.
9. **Exact secret name:** `URLHAUS_AUTH_KEY`
10. **Exact Firebase CLI configuration command:** `firebase functions:secrets:set URLHAUS_AUTH_KEY`
11. **Required function configuration:** Set via Functions env / Secret Manager and bind on `url`, `qr`, `file`, `phishing`, `unified`.
12. **Required deployment steps:** `npm --prefix functions run build && firebase deploy --only functions`
13. **Local testing instructions:** Add `URLHAUS_AUTH_KEY=...` in `functions/.env`.
14. **Expected successful response:** Normalized `known_malicious` (if `query_status === "ok"`) or `no_known_threat`.
15. **Common configuration errors:** Omitting `Auth-Key` (returns HTTP 401 on current abuse.ch API).
16. **Rate-limit considerations:** Cached 600s; results qualified alongside ThreatFox so abuse.ch overlaps do not double-count risk weights.
17. **Privacy considerations:** Never submits unverified private URLs to URLhaus submission endpoints; strictly read-only lookup. Note: URLhaus tracks malware distribution rather than general credential phishing.
18. **How to disable:** `CYBERSHIELD_DISABLE_URLHAUS=true`
19. **How to rotate credentials:** Rotate key in abuse.ch portal and update `URLHAUS_AUTH_KEY`.
20. **Actual implementation status:** Implemented (`checkUrlhaus`); awaits optional `URLHAUS_AUTH_KEY`.

---

### 4. abuse.ch ThreatFox
1. **Provider name:** abuse.ch ThreatFox
2. **Purpose:** Read-only IOC lookup (`search_ioc` and `search_hash`) against malware C2 / indicator corpus.
3. **Supported CyberShield tools:** URL Analyzer, QR Checker, File Safety Analyzer, Phishing Detector, Unified Threat Investigation.
4. **Official registration page:** https://auth.abuse.ch/ & docs https://threatfox.abuse.ch/api/
5. **Account requirements:** Free abuse.ch Auth account.
6. **Current access requirements:** `Auth-Key` header on `POST https://threatfox-api.abuse.ch/api/v1/`.
7. **Free-tier or billing considerations:** Free under abuse.ch fair-use terms.
8. **API key creation procedure:** Generate Auth-Key at https://auth.abuse.ch/.
9. **Exact secret name:** `THREATFOX_AUTH_KEY`
10. **Exact Firebase CLI configuration command:** `firebase functions:secrets:set THREATFOX_AUTH_KEY`
11. **Required function configuration:** Expose via Functions env / bind Secret Manager entry where used.
12. **Required deployment steps:** `npm --prefix functions run build && firebase deploy --only functions`
13. **Local testing instructions:** Add `THREATFOX_AUTH_KEY=...` in `functions/.env`.
14. **Expected successful response:** Normalized `known_malicious` (with malware family label) or `no_known_threat`.
15. **Common configuration errors:** `401 Unauthorized` when key missing; invalid JSON query type.
16. **Rate-limit considerations:** Cached 600s; qualified with URLhaus in `mergeProviderSignals`.
17. **Privacy considerations:** Read-only IOC queries only; never calls `submit_ioc`.
18. **How to disable:** `CYBERSHIELD_DISABLE_THREATFOX=true`
19. **How to rotate credentials:** Rotate via abuse.ch Auth Portal and update `THREATFOX_AUTH_KEY`.
20. **Actual implementation status:** Implemented (`checkThreatFox`); awaits optional `THREATFOX_AUTH_KEY`.

---

### 5. PhishTank
1. **Provider name:** PhishTank (`checkurl`)
2. **Purpose:** Checks sanitized HTTP/HTTPS URLs against community-verified phishing submissions.
3. **Supported CyberShield tools:** URL Analyzer, QR Checker, Phishing Detector, Unified Threat Investigation.
4. **Official registration page:** https://phishtank.org/developer_info.php
5. **Account requirements:** Works with descriptive `User-Agent: phishtank/cybershield-security`; registering an optional `app_key` raises rate limits. (Note: PhishTank developer app registration has periodically paused new signups; adapter works cleanly with or without `PHISHTANK_API_KEY`.)
6. **Current access requirements:** `POST https://checkurl.phishtank.com/checkurl/` (`url`, `format=json`, optional `app_key`).
7. **Free-tier or billing considerations:** Free non-commercial lookup API; strict community rate limits (`HTTP 429` / `509`).
8. **API key creation procedure:** Register developer application key at PhishTank Developer Info page when open.
9. **Exact secret name:** `PHISHTANK_API_KEY` (optional)
10. **Exact Firebase CLI configuration command:** `firebase functions:secrets:set PHISHTANK_API_KEY`
11. **Required function configuration:** Optional env/secret; executes cleanly when unset.
12. **Required deployment steps:** `npm --prefix functions run build && firebase deploy --only functions`
13. **Local testing instructions:** Works directly in Functions emulator; optionally add `PHISHTANK_API_KEY=...`.
14. **Expected successful response:** Differentiates `known_malicious` (`in_database && valid`), `suspicious` (`in_database && !valid`), `no_known_threat`, and `rate_limited`.
15. **Common configuration errors:** `HTTP 429`/`509` throttling or Cloudflare/bot blocks mapped cleanly to `rate_limited` / `temporarily_unavailable`.
16. **Rate-limit considerations:** Cached 900s (`cacheTtlSeconds: 900`).
17. **Privacy considerations:** Sends sanitized URL only after user consent. Absence never implies legitimacy.
18. **How to disable:** `CYBERSHIELD_DISABLE_PHISHTANK=true`
19. **How to rotate credentials:** Replace `PHISHTANK_API_KEY` in secret config.
20. **Actual implementation status:** Implemented (`checkPhishTank`); works unkeyed within community limits.

---

### 6. Have I Been Pwned — Pwned Passwords v3
1. **Provider name:** Have I Been Pwned (Pwned Passwords v3)
2. **Purpose:** Browser-side k-anonymity check for known breached password occurrences.
3. **Supported CyberShield tools:** Password Health Checker (`/password-checker`).
4. **Official registration page:** https://haveibeenpwned.com/API/v3 (Pwned Passwords range API does not require an API key).
5. **Account requirements:** None (open public API; CC BY 4.0 attribution).
6. **Current access requirements:** `GET https://api.pwnedpasswords.com/range/{first5UpperSha1}` with `Add-Padding: true`.
7. **Free-tier or billing considerations:** Free with no subscription key; account-email breach endpoint (`/breachedaccount`) is separate, paid, and NOT used here.
8. **API key creation procedure:** Not applicable (`secretName: null`).
9. **Exact secret name:** None required.
10. **Exact Firebase CLI configuration command:** None required (executes directly inside user's browser via `checkPasswordPwnedKAnonymity`).
11. **Required function configuration:** None (browser-only preserves strict zero-transmission of passwords to Cloud Functions).
12. **Required deployment steps:** Included in standard frontend build (`npm run build`).
13. **Local testing instructions:** Enter password in Password Checker -> click Authorize under **Known Breach Corpus Check (k-Anonymity)**.
14. **Expected successful response:** `'breached'` (with occurrence count), `'not_found'`, or `'unavailable'`.
15. **Common configuration errors:** Corporate firewall blocking `api.pwnedpasswords.com` degrades cleanly to `'unavailable'`.
16. **Rate-limit considerations:** Triggered solely on explicit user click; never auto-queried per keystroke.
17. **Privacy considerations:** Raw password and full SHA-1 hash NEVER leave browser memory; SHA-1 is used strictly for HIBP protocol compatibility; padded `:0` responses discarded locally.
18. **How to disable:** `CYBERSHIELD_DISABLE_PWNED_PASSWORDS=true` in registry status metadata; browser control requires explicit consent.
19. **How to rotate credentials:** None required.
20. **Actual implementation status:** Implemented (`src/services/securityEngine/pwnedPasswords.ts`); verified with unit tests against k-anonymity mock.

---

### 7. IANA RDAP Domain Intelligence & Google DNS-over-HTTPS
1. **Provider name:** IANA RDAP (`rdap`) & Google DoH (`google_doh`)
2. **Purpose:** Authoritative registrar/creation/expiration metadata and `A`, `AAAA`, `CNAME`, `MX`, `TXT` resolution with DNS-rebinding SSRF prevention.
3. **Supported CyberShield tools:** URL Analyzer, QR Checker (URLs), Unified Threat Investigation.
4. **Official registration page:** https://data.iana.org/rdap/dns.json & https://developers.google.com/speed/public-dns/docs/doh
5. **Account / Key requirements:** None required.
6. **Secret / CLI commands:** None required (`CYBERSHIELD_DISABLE_RDAP` / `CYBERSHIELD_DISABLE_GOOGLE_DOH` can disable).
7. **Privacy & SSRF controls:** Blocks loopback, RFC 1918, CGNAT, link-local (`169.254.169.254`), `.local`/`.internal`, and halts immediately if DNS `A`/`AAAA` resolves to private space. Omits personal registrant contact details. Missing/redacted RDAP or missing DNS records are never treated as malicious alone.
8. **Actual implementation status:** Implemented (`functions/src/utils/urlIntel.ts` + `normalizeDomainIntelSignals`).

---

### 8. AbuseIPDB v2
1. **Provider name:** AbuseIPDB v2
2. **Purpose:** Public IP reputation score & report count (`GET https://api.abuseipdb.com/api/v2/check`).
3. **Supported tools:** URL Analyzer, Unified Threat Investigation (public non-reserved IPs only).
4. **Registration:** https://www.abuseipdb.com/register & docs https://docs.abuseipdb.com/
5. **Secret name:** `ABUSEIPDB_API_KEY` (`firebase functions:secrets:set ABUSEIPDB_API_KEY`)
6. **Privacy / SSRF:** Blocks all private/loopback/reserved IPs before calling AbuseIPDB; qualifies shared cloud/CDN hosting IPs carefully.
7. **Status:** Implemented (`checkAbuseIpDb`); awaits optional `ABUSEIPDB_API_KEY`.

---

### 9. AlienVault OTX & urlscan.io (Optional Read-Only Archive)
- **AlienVault OTX (`OTX_API_KEY`):** https://otx.alienvault.com/ — queries community threat pulses (`X-OTX-API-KEY` header) on domain, IP, and SHA-256 hashes.
- **urlscan.io (`URLSCAN_API_KEY`):** https://urlscan.io/docs/api/ — queries **Search API v1 only** (`GET /api/v1/search/?q=page.domain:...`) using `API-Key` header. Never auto-submits URLs to `/api/v1/scan/`.

---

### 10. Google Gemini (`@google/genai` — ShieldAI)
1. **Provider name:** Gemini (`@google/genai`)
2. **Purpose:** Optional grounded natural-language explanations, summaries, and Q&A (`gemini-2.5-flash` configurable via `GEMINI_MODEL`).
3. **Registration:** https://aistudio.google.com/apikey
4. **Secret name:** `GEMINI_API_KEY` (`firebase functions:secrets:set GEMINI_API_KEY`)
5. **Safety & Privacy:** All analyzed text/URLs are explicitly treated as untrusted data; raw passwords/secrets/file bytes are blocked; deterministic local engines never depend on Gemini.
6. **Status:** Implemented using official `@google/genai` SDK (`functions/src/utils/gemini.ts`).

---

## Procedure for Adding a Future Provider

1. **Register Provider Metadata:** Add a `ProviderRegistryEntry` in `functions/src/providers/registry.ts` (and mirror its `ProviderId` union in `src/services/ai/aiTypes.ts`).
2. **Implement Adapter Function:** Add a timeout-bounded, cached lookup function inside `functions/src/providers/adapters.ts` (reusing SSRF guards and returning `NormalizedThreatSignal`).
3. **Configure Optional Secret & Env Toggle:** Add `<KEY_NAME>` and `CYBERSHIELD_DISABLE_<NAME>` placeholders cleanly in `functions/.env.example`.
4. **Map Evidence:** Ensure `mergeProviderSignals` in `src/services/securityEngine/riskEngine.ts` handles any provider-specific deduplication or conflict nuance.
5. **Add Mocked Unit Tests:** Cover configured hit, clean (`no_known_threat`), missing key (`not_configured`), HTTP 429 (`rate_limited`), and timeout (`unavailable`) paths in `src/test/`.
6. **Update This Document:** Add all 20 checklist items to `docs/API_INTEGRATION_GUIDE.md`.

### Reusable Backend Adapter Template

```ts
export async function checkCustomProvider(target: string): Promise<NormalizedThreatSignal> {
  const statusInfo = getProviderStatus("virustotal"); // replace with new ProviderId
  if (!statusInfo.enabled || !statusInfo.configured) {
    return makeUnusableSignal(
      statusInfo.id,
      "url",
      statusInfo.enabled ? "not_configured" : "unavailable",
      statusInfo.state,
      statusInfo.statusNote,
      ["Provider credential unavailable; local rules remain active."],
      target
    );
  }
  const cacheKey = `custom:${target}`;
  const cached = getCachedProviderValue<NormalizedThreatSignal>(cacheKey);
  if (cached) return cached;

  const key = readProviderSecret(statusInfo.secretName)!;
  // Execute fetchJsonWithTimeout(..., statusInfo.timeoutMs), handle 429 & non-OK,
  // normalize to NormalizedThreatSignal, cache for statusInfo.cacheTtlSeconds, and return.
  void key;
  throw new Error("Implement lookup");
}
```
