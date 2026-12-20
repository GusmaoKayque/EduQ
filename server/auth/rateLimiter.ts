interface Bucket {
  count: number;
  resetAt: number;
}

export class LoginRateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly maxAttempts = 8,
    private readonly windowMs = 15 * 60 * 1000
  ) {}

  private prune(now: number): void {
    if (this.buckets.size < 1000) return;
    for (const [key, b] of this.buckets) {
      if (b.resetAt <= now) this.buckets.delete(key);
    }
  }

  isBlocked(key: string, now = Date.now()): boolean {
    this.prune(now);
    const bucket = this.buckets.get(key);
    if (!bucket) return false;
    if (bucket.resetAt <= now) {
      this.buckets.delete(key);
      return false;
    }
    return bucket.count >= this.maxAttempts;
  }

  recordFailure(key: string, now = Date.now()): void {
    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      return;
    }
    existing.count += 1;
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }
}
