// Finds room on the pond for a whole works. It goes down in its own shape if that fits
// anywhere. Otherwise its parts shuffle closer or further apart, but only as far as every
// hand can still reach what it was shown and every minnow still finds its way. Beside other
// works it prefers a spot where nobody's minnows go astray, if there is one.
import { RULES, THINGS } from "../data/things.js";
import { apart, createWorks, groups, handleOf, holdsLamps, lampFor, links, POND, TOUCH } from "./works.js";
import { clamp, distance } from "./rng.js";

const STEP = 6;
const WIDE = Math.floor((POND.right - POND.left) / STEP) + 1;
const HIGH = Math.floor((POND.bottom - POND.top) / STEP) + 1;
const BEND = 78; // how far a part may shift from its place
const TRIES = [240, 10]; // how many spots to look at for a good one, whole and bent
const PICKY = [600, 30]; // and when it has to be one where a hand can sink it
const cell = (x, y) => {
  const [i, j] = [Math.round((x - POND.left) / STEP), Math.round((y - POND.top) / STEP)];
  return i < 0 || j < 0 || i >= WIDE || j >= HIGH ? -1 : j * WIDE + i;
};
const snap = (at, from) => from + Math.round((at - from) / STEP) * STEP;
const around = [];
for (let i = -13; i <= 13; i++) for (let j = -13; j <= 13; j++) if (Math.hypot(i, j) * STEP <= BEND) around.push([i * STEP, j * STEP, Math.hypot(i, j)]);
around.sort((a, b) => a[2] - b[2]);

// Which hand has to reach which part, going by what it was shown. Old works don't remember.
function ties(parts) {
  const found = [];
  parts.forEach((hand, h) => {
    if (hand.kind !== "hand") return;
    parts.forEach((part, p) => {
      const handle = handleOf(part);
      if (p !== h && (hand.tape ? hand.tape.touches.some((touch) => touch.target === part.id) : distance(hand.x, hand.y, handle.x, handle.y) <= RULES.reach)) found.push([h, p]);
    });
  });
  return found;
}
function paths(parts) {
  const works = createWorks();
  works.things = parts.map((part) => ({ ...part }));
  return links(works).map(({ from, to }) => `${from.id}>${to.id}`).sort().join();
}
// How good a place is, up to 3. This works and everything around it should keep their minnows to
// themselves. And a hand that holds lamps should be able to reach the lamp, which may be the lamp of
// several works at once if they do run together. `picky` puts that first.
const BEST = 3;
function judge(works, taken, picky) {
  const here = [...works.things.map((thing) => ({ ...thing, ...thing.glide })), ...taken.map((part, n) => ({ ...part, id: `t${n}` }))];
  const before = paths(here);
  const keepers = holdsLamps(works);
  return (laid) => {
    const fresh = laid.map((part, n) => ({ ...part, id: `n${n}` }));
    const apart = paths([...here, ...fresh]) === [before, paths(fresh)].filter(Boolean).join().split(",").sort().join();
    if (!keepers.length) return apart ? BEST : 2;
    const pond = { ...works, things: [...here, ...fresh.map((part) => ({ ...part, set: "new" }))] };
    const group = groups(pond).find(({ things }) => things.some((thing) => thing.id === "n0"));
    const near = (at, more = 0) => keepers.some((hand) => distance(at.x, at.y, hand.x, hand.y) < RULES.lampReach + more);
    // Roughly first, because working out where the lamp would really hang takes longer.
    const reached = near(group, 60) && near(lampFor(pond, group));
    return (apart ? (picky ? 1 : 2) : 0) + (reached ? (picky ? 2 : 1) : 0);
  };
}
// The best of these, and the first of equals.
function pick(list, tries, score) {
  let best = { laid: null, good: -1 };
  let n = 0;
  for (const laid of list) {
    const good = score(laid);
    if (good > best.good) best = { laid, good };
    if (good === BEST || ++n >= tries) break;
  }
  return best;
}

// `parts` are measured from their middle. Returns them with their places on the pond, or null.
// If `picky`, a place where no hand could reach the lamp is no place at all.
export function layOut(works, parts, near, taken = [], picky = false) {
  const tries = picky ? PICKY : TRIES;
  const others = [...works.things.map((thing) => ({ kind: thing.kind, ...(thing.glide || { x: thing.x, y: thing.y }) })), ...taken];
  const open = {};
  for (const { kind } of parts) {
    if (open[kind]) continue;
    const map = (open[kind] = new Uint8Array(WIDE * HIGH).fill(1));
    for (const other of others) for (let j = 0; j < HIGH; j++) for (let i = 0; i < WIDE; i++) {
      const [x, y] = [POND.left + i * STEP, POND.top + j * STEP];
      if (Math.abs(x - other.x) < 90 && Math.abs(y - other.y) < 90 && map[j * WIDE + i] && !apart({ kind, x, y }, other)) map[j * WIDE + i] = 0;
    }
  }
  const isOpen = (kind, x, y) => open[kind][cell(x, y)] === 1;
  const place = (x, y) => parts.map((part) => ({ ...part, x: x + part.x, y: y + part.y }));
  // Always the same spots, only in a different order, so whether there's room at all never depends
  // on where it was asked for.
  const spots = (step) => {
    const list = [];
    const from = { x: clamp(near.x, POND.left, POND.right), y: clamp(near.y, POND.top, POND.bottom) };
    for (let y = POND.top; y <= POND.bottom; y += step) for (let x = POND.left; x <= POND.right; x += step) list.push([x, y, (x - from.x) ** 2 + (y - from.y) ** 2]);
    return list.sort((a, b) => a[2] - b[2]);
  };
  // The map is a little coarse, so a place it likes is measured properly.
  const clear = (kind, x, y) => others.every((other) => apart({ kind, x, y }, other));
  const score = judge(works, taken, picky);
  const whole = function* () {
    for (const [x, y] of spots(STEP)) if (parts.every((part) => isOpen(part.kind, x + part.x, y + part.y)) && parts.every((part) => clear(part.kind, x + part.x, y + part.y))) yield place(x, y);
  };
  const asItIs = pick(whole(), tries[0], score);
  if (asItIs.good === BEST) return asItIs.laid;

  const needs = ties(parts);
  const wanted = paths(parts);
  // This runs hundreds of thousands of times for one drag, so the same sums as `apart` and `inReach`
  // are done here without roots or new objects.
  const sizes = parts.map(({ kind }) => ({ radius: THINGS[kind].radius, ...THINGS[kind].handle }));
  const gaps = sizes.map((a) => sizes.map((b) => [(a.radius + b.radius - TOUCH) ** 2, (a.r + b.r) ** 2]));
  const reach = (RULES.reach - 5) ** 2;
  const at = parts.map(() => ({ x: 0, y: 0 }));
  const fits = (n, x, y) => {
    const me = sizes[n];
    for (let i = 0; i < n; i++) {
      const [dx, dy] = [at[i].x - x, at[i].y - y];
      if (dx * dx + dy * dy < gaps[i][n][0]) return false;
      const [hx, hy] = [dx + sizes[i].x - me.x, dy + sizes[i].y - me.y];
      if (hx * hx + hy * hy < gaps[i][n][1]) return false;
    }
    for (const [h, p] of needs) {
      if (Math.max(h, p) !== n) continue;
      const [hand, target] = [h === n ? { x, y } : at[h], p === n ? { x, y } : at[p]];
      const [dx, dy] = [target.x + sizes[p].x - hand.x, target.y + sizes[p].y - hand.y];
      if (dx * dx + dy * dy > reach) return false;
    }
    return true;
  };
  const bent = function* () {
    for (const [x, y] of spots(STEP * 2)) {
      const done = parts.every((part, n) => {
        // On the map's own points, where it's exact.
        const [homeX, homeY] = [snap(x + part.x, POND.left), snap(y + part.y, POND.top)];
        for (const [dx, dy] of around) if (isOpen(part.kind, homeX + dx, homeY + dy) && fits(n, homeX + dx, homeY + dy)) return (at[n] = { x: homeX + dx, y: homeY + dy });
        return false;
      });
      if (!done) continue;
      const laid = parts.map((part, n) => ({ ...part, ...at[n] }));
      if (paths(laid) === wanted) yield laid;
    }
  };
  const other = pick(bent(), tries[1], score);
  const best = other.good > asItIs.good ? other : asItIs;
  return picky && best.good < 2 ? null : best.laid;
}
