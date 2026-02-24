// ── Simple in-memory response cache ─────────────────────────
const cache = new Map();
const MAX_SIZE = 200;
const TTL = 30 * 60 * 1000; // 30 minutes

export function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > TTL) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

export function setCache(key, value) {
  // Evict oldest if full
  if (cache.size >= MAX_SIZE) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
  cache.set(key, { value, timestamp: Date.now() });
}

/**
 * Build a cache key from mode + persona + input.
 * Only cache for quick / learning / exam — never for debate.
 */
export function makeCacheKey(mode, personaName, input) {
  if (mode === "debate") return null; // never cache debate
  return `${mode}:${personaName}:${input.trim().toLowerCase().slice(0, 200)}`;
}

export function cacheStats() {
  return { size: cache.size, maxSize: MAX_SIZE };
}
