// random.js — seeded randomness for When the Mountain Calls.
// One seed must always build the same pass, the same quest and the same
// encounters, so every random choice in the game flows through here.

/** Hash any seed text or number into a 32-bit integer. */
export function hashSeed(seed) {
  const text = String(seed);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A small deterministic generator (mulberry32) with handy helpers. */
export function makeRng(seed) {
  let state = hashSeed(seed) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Integer in [low, high], both ends included. */
    int(low, high) {
      return low + Math.floor(next() * (high - low + 1));
    },
    /** True with the given probability (0..1). */
    chance(probability) {
      return next() < probability;
    },
    /** One element of a non-empty list. */
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    /** A shuffled copy; the original list is left alone. */
    shuffled(list) {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

/** Short human-readable seed label shown in the status panel. */
export function seedLabel(seed) {
  return `SEED ${String(seed).toUpperCase()}`;
}
