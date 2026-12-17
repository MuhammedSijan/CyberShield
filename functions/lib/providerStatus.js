"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getProviderStatusProxy = void 0;
const https_1 = require("firebase-functions/v2/https");
const registry_1 = require("./providers/registry");
const rateLimit_1 = require("./utils/rateLimit");
/**
 * Authenticated read-only endpoint returning server provider capability & configuration
 * states (NEVER returning secret values or sensitive environment strings).
 */
exports.getProviderStatusProxy = (0, https_1.onCall)({
    region: "us-central1",
    enforceAppCheck: process.env.ENFORCE_APP_CHECK === "true",
    secrets: ["GEMINI_API_KEY", "VIRUSTOTAL_API_KEY"],
}, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required to inspect provider status.");
    }
    (0, rateLimit_1.enforceRateLimit)(request.auth.uid, "getProviderStatusProxy", 30, 60_000);
    return {
        providers: (0, registry_1.getAllProviderStatuses)(),
        timestamp: new Date().toISOString(),
    };
});
//# sourceMappingURL=providerStatus.js.map