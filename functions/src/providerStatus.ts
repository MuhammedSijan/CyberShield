import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getAllProviderStatuses } from "./providers/registry";
import { enforceRateLimit } from "./utils/rateLimit";

/**
 * Authenticated read-only endpoint returning server provider capability & configuration
 * states (NEVER returning secret values or sensitive environment strings).
 */
export const getProviderStatusProxy = onCall<Record<string, never>>(
  {
    region: "us-central1",
    enforceAppCheck: process.env.ENFORCE_APP_CHECK === "true",
    secrets: ["GEMINI_API_KEY", "VIRUSTOTAL_API_KEY"],
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentication is required to inspect provider status.");
    }
    enforceRateLimit(request.auth.uid, "getProviderStatusProxy", 30, 60_000);

    return {
      providers: getAllProviderStatuses(),
      timestamp: new Date().toISOString(),
    };
  }
);
