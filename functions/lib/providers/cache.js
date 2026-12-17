"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCachedProviderValue = getCachedProviderValue;
exports.setCachedProviderValue = setCachedProviderValue;
exports.clearProviderCache = clearProviderCache;
const MAX_CACHE_ENTRIES = 400;
const store = new Map();
function getCachedProviderValue(key) {
    const entry = store.get(key);
    if (!entry)
        return null;
    if (Date.now() > entry.expiresAt) {
        store.delete(key);
        return null;
    }
    return entry.value;
}
function setCachedProviderValue(key, value, ttlSeconds) {
    if (ttlSeconds <= 0)
        return;
    if (store.size >= MAX_CACHE_ENTRIES) {
        const oldest = store.keys().next().value;
        if (oldest)
            store.delete(oldest);
    }
    store.set(key, {
        value,
        expiresAt: Date.now() + ttlSeconds * 1000,
    });
}
function clearProviderCache() {
    store.clear();
}
//# sourceMappingURL=cache.js.map