export interface Rng {
  /** Uniform float in [0, 1). */
  next(): number;
  /** Uniform integer in [0, maxExclusive). */
  int(maxExclusive: number): number;
  pick<T>(items: readonly T[]): T;
}

/**
 * One step of the mulberry32 PRNG, threaded explicitly so callers that must stay
 * pure (the reducer, and therefore the AI) can carry the seed in their own state.
 */
export function nextRandom(seed: number): { value: number; seed: number } {
  const advanced = (seed + 0x6d2b79f5) >>> 0;
  let t = advanced;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: advanced };
}

export function nextInt(seed: number, maxExclusive: number): { value: number; seed: number } {
  const step = nextRandom(seed);
  return { value: Math.floor(step.value * maxExclusive), seed: step.seed };
}

export function pickFrom<T>(seed: number, items: readonly T[]): { value: T; seed: number } {
  const step = nextInt(seed, items.length);
  const value = items[step.value];
  if (value === undefined) throw new Error('pickFrom() called with an empty array');
  return { value, seed: step.seed };
}

/** Stateful wrapper over {@link nextRandom} for callers that do not need purity. */
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  const next = (): number => {
    const step = nextRandom(state);
    state = step.seed;
    return step.value;
  };
  const int = (maxExclusive: number): number => Math.floor(next() * maxExclusive);
  return {
    next,
    int,
    pick<T>(items: readonly T[]): T {
      const item = items[int(items.length)];
      if (item === undefined) throw new Error('pick() called with an empty array');
      return item;
    },
  };
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}
