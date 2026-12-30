/**
 * Deterministic PRNG + Fisher-Yates shuffle + source-interleaved default ordering
 * for /skills/. Pure functions so SSR and client hydration produce identical order.
 */

export function hashSeed(input: string): number {
  let h = 0x811c9dc5;
  const s = String(input || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function createPrng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function fisherYatesShuffle<T>(items: readonly T[], seed: number | string): T[] {
  const out = [...items];
  const rand = createPrng(typeof seed === 'number' ? seed : hashSeed(seed));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Seeded Fisher-Yates shuffle within each source bucket, then interleaved so
 * original / skills.sh / clawhub appear together from the very first cards.
 */
export function mixSkillsDeterministic<T extends { origin: string }>(items: readonly T[], seed = 'echonote-skills-mix-v1'): T[] {
  const buckets: Record<string, T[]> = { original: [], 'skills.sh': [], clawhub: [] };
  const other: T[] = [];
  for (const it of items) {
    if (it.origin === 'original' || it.origin === 'skills.sh' || it.origin === 'clawhub') {
      buckets[it.origin].push(it);
    } else {
      other.push(it);
    }
  }
  const orig = fisherYatesShuffle(buckets.original, `${seed}:original`);
  const ss = fisherYatesShuffle(buckets['skills.sh'], `${seed}:skills.sh`);
  const ch = fisherYatesShuffle(buckets.clawhub, `${seed}:clawhub`);

  const result: T[] = [];
  let oi = 0, si = 0, ci = 0;
  // Cycle pattern: original, skills.sh, clawhub, skills.sh, clawhub
  const pattern = ['original', 'skills.sh', 'clawhub', 'skills.sh', 'clawhub'] as const;
  while (oi < orig.length || si < ss.length || ci < ch.length) {
    let progressed = false;
    for (const src of pattern) {
      if (src === 'original' && oi < orig.length) { result.push(orig[oi++]); progressed = true; }
      else if (src === 'skills.sh' && si < ss.length) { result.push(ss[si++]); progressed = true; }
      else if (src === 'clawhub' && ci < ch.length) { result.push(ch[ci++]); progressed = true; }
    }
    if (!progressed) break;
  }
  return [...result, ...fisherYatesShuffle(other, `${seed}:other`)];
}
