interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export class MemoryRateLimiter {
  private readonly buckets = new Map<string, RateLimitBucket>();
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxEntries: number;

  constructor(options: {
    windowMs: number;
    maxRequests: number;
    maxEntries?: number;
  }) {
    this.windowMs = options.windowMs;
    this.maxRequests = options.maxRequests;
    this.maxEntries = Math.max(10, Math.floor(options.maxEntries ?? 5000));
  }

  private pruneAndEvict(now: number): void {
    if (this.buckets.size < this.maxEntries && this.buckets.size <= 2000) {
      return;
    }

    for (const [k, bucket] of this.buckets.entries()) {
      if (bucket.resetAt <= now) {
        this.buckets.delete(k);
      }
    }

    while (this.buckets.size >= this.maxEntries) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) break;
      this.buckets.delete(oldestKey);
    }
  }

  consume(
    key: string,
    now = Date.now(),
  ): { allowed: boolean; retryAfterSeconds: number } {
    this.pruneAndEvict(now);

    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      if (existing) {
        this.buckets.delete(key);
      }
      if (this.buckets.size >= this.maxEntries) {
        const oldestKey = this.buckets.keys().next().value;
        if (oldestKey !== undefined) {
          this.buckets.delete(oldestKey);
        }
      }
      this.buckets.set(key, {
        count: 1,
        resetAt: now + this.windowMs,
      });
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (existing.count >= this.maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000),
      );
      return { allowed: false, retryAfterSeconds };
    }

    existing.count += 1;
    // Refresh insertion order for LRU-like eviction when active
    this.buckets.delete(key);
    this.buckets.set(key, existing);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  get size(): number {
    return this.buckets.size;
  }
}
