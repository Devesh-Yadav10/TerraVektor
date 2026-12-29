interface CacheEntry<V> {
  value: V;
  expiresAt: number;
  keys: string[];
}

/** Entry-bounded LRU with fixed expiry. Aliases share an entry and its lifetime. */
export class TtlCache<V> {
  private readonly entriesByKey = new Map<string, CacheEntry<V>>();
  private readonly recent = new Map<CacheEntry<V>, true>();

  constructor(
    private readonly limit: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {
    if (!Number.isInteger(limit) || limit < 1 || !Number.isFinite(ttlMs) || ttlMs <= 0) {
      throw new RangeError('Cache limit and TTL must be positive');
    }
  }

  private remove(entry: CacheEntry<V>): void {
    this.recent.delete(entry);
    for (const key of entry.keys) this.entriesByKey.delete(key);
  }

  private expire(): void {
    const now = this.now();
    for (const entry of this.recent.keys()) {
      if (entry.expiresAt <= now) this.remove(entry);
    }
  }

  get(key: string): V | undefined {
    const entry = this.entriesByKey.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.remove(entry);
      return undefined;
    }
    this.recent.delete(entry);
    this.recent.set(entry, true);
    return entry.value;
  }

  set(key: string, value: V, aliases: readonly string[] = []): void {
    this.expire();
    const keys = [...new Set([key, ...aliases])];
    for (const name of keys) {
      const previous = this.entriesByKey.get(name);
      if (previous) this.remove(previous);
    }
    const entry = { value, expiresAt: this.now() + this.ttlMs, keys };
    this.recent.set(entry, true);
    for (const name of keys) this.entriesByKey.set(name, entry);
    while (this.recent.size > this.limit) {
      const oldest = this.recent.keys().next().value;
      if (oldest) this.remove(oldest);
    }
  }

  *entries(): IterableIterator<[string, V]> {
    this.expire();
    for (const entry of this.recent.keys()) yield [entry.keys[0], entry.value];
  }

  *values(): IterableIterator<V> {
    for (const [, value] of this.entries()) yield value;
  }

  get size(): number {
    this.expire();
    return this.recent.size;
  }
}
