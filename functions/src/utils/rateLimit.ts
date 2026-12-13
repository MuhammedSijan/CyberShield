import { HttpsError } from "firebase-functions/v2/https";

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

/**
 * Simple per-instance sliding window rate limiter per authenticated user and action.
 */
export function enforceRateLimit(uid: string, action: string, maxRequests = 25, windowMs = 60_000): void {
  const key = `${uid}:${action}`;
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  if (current.count >= maxRequests) {
    const retryAfterSec = Math.ceil((current.resetAt - now) / 1000);
    throw new HttpsError(
      "resource-exhausted",
      `Rate limit exceeded for ${action}. Please wait ${retryAfterSec}s before retrying.`
    );
  }

  current.count += 1;
}
