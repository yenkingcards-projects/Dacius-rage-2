// Seeded random numbers. The battle sim only uses these, so a raid with the same seed and the
// same taps always plays out the same way (needed later to check online raids by replaying them).
export function rng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
export function hash(...a) {
  let h = 2166136261;
  for (const v of a) { h ^= (v | 0); h = Math.imul(h, 16777619); h ^= h >>> 13; }
  return h >>> 0;
}
