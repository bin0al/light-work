// The only source of randomness in game logic. `holder.seed` is part of the save.
export function random(holder) {
  holder.seed = (holder.seed + 0x6d2b79f5) >>> 0;
  let t = holder.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (holder, [low, high]) => low + random(holder) * (high - low);
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const distance = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
