"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.enforceRateLimit = enforceRateLimit;
const https_1 = require("firebase-functions/v2/https");
const buckets = new Map();
/**
 * Simple per-instance sliding window rate limiter per authenticated user and action.
 */
function enforceRateLimit(uid, action, maxRequests = 25, windowMs = 60_000) {
    const key = `${uid}:${action}`;
    const now = Date.now();
    const current = buckets.get(key);
    if (!current || current.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return;
    }
    if (current.count >= maxRequests) {
        const retryAfterSec = Math.ceil((current.resetAt - now) / 1000);
        throw new https_1.HttpsError("resource-exhausted", `Rate limit exceeded for ${action}. Please wait ${retryAfterSec}s before retrying.`);
    }
    current.count += 1;
}
//# sourceMappingURL=rateLimit.js.map