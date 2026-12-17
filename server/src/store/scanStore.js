import { config } from '../config.js';

/**
 * Ephemeral in-memory store for scan results with automatic TTL eviction and ownership metadata.
 * Uploaded source code is never stored here — only sanitized scan findings and metadata.
 */
class ScanStore {
  constructor(ttlMs = config.scanTtlMs) {
    this.ttlMs = ttlMs;
    this.store = new Map();
    this.cleanupTimer = setInterval(() => this.evictExpired(), 60 * 1000);
    // Allow Node process to exit cleanly without waiting on cleanup interval
    if (this.cleanupTimer.unref) {
      this.cleanupTimer.unref();
    }
  }

  set(scanId, result, ownership = {}) {
    const expiresAt = Date.now() + this.ttlMs;
    this.store.set(scanId, {
      result,
      ownerId: ownership.ownerId ?? null,
      guestTokenHash: ownership.guestTokenHash ?? null,
      expiresAt,
    });
    return result;
  }

  getEntry(scanId) {
    const entry = this.store.get(scanId);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(scanId);
      return null;
    }
    return entry;
  }

  get(scanId) {
    const entry = this.getEntry(scanId);
    return entry ? entry.result : null;
  }

  delete(scanId) {
    return this.store.delete(scanId);
  }

  evictExpired() {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.expiresAt) {
        this.store.delete(key);
      }
    }
  }

  clear() {
    this.store.clear();
  }

  destroy() {
    clearInterval(this.cleanupTimer);
    this.store.clear();
  }
}

export const scanStore = new ScanStore();
export { ScanStore };
