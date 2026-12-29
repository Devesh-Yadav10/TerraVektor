import { describe, expect, it } from 'vitest';
import { TtlCache } from './ttl-cache';

describe('TtlCache', () => {
  it('evicts the least recently used entry and all its aliases', () => {
    const cache = new TtlCache<string>(2, 100, () => 0);
    cache.set('a', 'A', ['id-a']);
    cache.set('b', 'B', ['id-b']);
    expect(cache.get('id-a')).toBe('A');
    cache.set('c', 'C');
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('id-b')).toBeUndefined();
    expect(cache.get('a')).toBe('A');
    expect(cache.size).toBe(2);
    expect([...cache.values()]).toEqual(['C', 'A']);
  });

  it('expires on the original insertion deadline, not the last read', () => {
    let now = 0;
    const cache = new TtlCache<number>(3, 100, () => now);
    cache.set('a', 1, ['alias']);
    now = 99;
    expect(cache.get('alias')).toBe(1);
    now = 100;
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('alias')).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it('removes obsolete aliases and resets expiry on replacement', () => {
    let now = 0;
    const cache = new TtlCache<number>(2, 100, () => now);
    cache.set('a', 1, ['old']);
    now = 90;
    cache.set('a', 2, ['new']);
    now = 100;
    expect(cache.get('old')).toBeUndefined();
    expect(cache.get('new')).toBe(2);
    expect([...cache.entries()]).toEqual([['a', 2]]);
  });

  it('never keeps more than the configured number of unique previews', () => {
    const cache = new TtlCache<Buffer>(50, 100, () => 0);
    for (let i = 0; i < 500; i++) {
      cache.set(String(i), Buffer.alloc(1024));
      expect(cache.size).toBeLessThanOrEqual(50);
    }
    expect(cache.get('449')).toBeUndefined();
    expect(cache.get('450')).toBeDefined();
    expect(cache.get('499')).toBeDefined();
  });

  it('does not return expired values in iteration or count aliases twice', () => {
    let now = 0;
    const cache = new TtlCache<number>(10, 100, () => now);
    cache.set('first', 1, ['id1']);
    now = 50;
    cache.set('second', 2, ['id2']);
    now = 100;
    expect([...cache.values()]).toEqual([2]);
    expect([...cache.entries()]).toEqual([['second', 2]]);
    expect(cache.size).toBe(1);
  });
});
