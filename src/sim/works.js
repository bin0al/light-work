// Contraptions, goods and spare hands. The player's finger and a spare hand
// work handles through the same three functions: grab, move, letGo.
import { RULES, THINGS } from "../data/things.js";
import { clamp, distance, turnTo } from "./rng.js";

const TAU = Math.PI * 2;
const PULL_FULL = 52;
export const TOUCH = 8; // how far two floating things may overlap. Their corners are rounder than that.
export const POND = { left: 46, right: 354, top: 118, bottom: 520 };
export const ROD = { x: 206, y: 580, r: 50 }; // where a hand takes hold of the rod

export function createWorks(multiplier = 1) {
  return { things: [], goods: [], nextId: 1, multiplier, sold: 0, events: [], orders: [], tick: 0 };
}

export function addThing(works, kind, x, y) {
  const thing = { id: works.nextId++, kind, x, y, turned: 0, angle: 0, pull: 0, press: 0, holder: null, owner: null, tray: [], rest: 0, loose: works.tick };
  if (kind === "hand") Object.assign(thing, { spring: 0, tape: null, t: 0, hx: x - 20, hy: y, gripping: null, asleep: true });
  works.things.push(thing);
  return thing;
}
export const find = (works, id) => works.things.find((thing) => thing.id === id);

export function handleOf(thing) {
  const { handle } = THINGS[thing.kind];
  return { x: thing.x + handle.x, y: thing.y + handle.y, r: handle.r, type: handle.type };
}

// A gesture that was called off leaves nothing half done.
export const calm = () => ({ pull: 0, trail: null, flashes: 0, reachTo: null });

// Two things float side by side without covering each other, and without a thumb on one
// handle ever landing on the other.
export function apart(a, b) {
  if (distance(a.x, a.y, b.x, b.y) < THINGS[a.kind].radius + THINGS[b.kind].radius - TOUCH) return false;
  const [one, two] = [handleOf(a), handleOf(b)];
  return distance(one.x, one.y, two.x, two.y) >= one.r + two.r;
}

// ---- Working a handle -------------------------------------------------------

export function grab(works, thing, who, x, y) {
  if (thing.holder !== null && thing.holder !== who) return false;
  const handle = handleOf(thing);
  thing.holder = who;
  thing.gripX = x;
  thing.gripY = y;
  thing.gripAngle = Math.atan2(y - handle.y, x - handle.x);
  if (handle.type === "crank" || handle.type === "key") thing.angle = thing.gripAngle;
  if (handle.type === "press") {
    thing.press = 1;
    fire(works, thing, who);
  } else if (handle.type === "carry") thing.reachTo = { x, y };
  else if (handle.type === "scrub") Object.assign(thing, { far: [[x, 0], [y, 0]], rubX: 0, rubY: 0 });
  else if (handle.type === "flick") thing.trail = [[x, y]];
  else if (handle.type === "hold") Object.assign(thing, { press: 1, held: 0, flashes: 0 });
  return true;
}

// Returns how far a crank or key turned, so lessons can be measured.
export function move(works, thing, who, x, y) {
  if (thing.holder !== who) return 0;
  const handle = handleOf(thing);
  if (handle.type === "pull") {
    const length = clamp(distance(x, y, thing.gripX, thing.gripY), 0, PULL_FULL + 8);
    if (length >= PULL_FULL && thing.pull < PULL_FULL) works.events.push({ type: "cocked", id: thing.id, x: handle.x, y: handle.y });
    thing.pull = length;
    thing.pullAngle = Math.atan2(y - thing.gripY, x - thing.gripX);
    return 0;
  }
  if (handle.type === "carry") return ((thing.reachTo = { x, y }), 0);
  if (handle.type === "scrub") return (scrub(works, thing, who, x, y), 0);
  if (handle.type === "flick") {
    thing.trail.push([x, y]);
    if (thing.trail.length > 9) thing.trail.shift();
    return 0;
  }
  if (handle.type === "hold") {
    if (++thing.held % RULES.sweep === 0) flash(works, thing, who);
    return 0;
  }
  if (handle.type === "press" || distance(x, y, handle.x, handle.y) < 4) return 0;
  const angle = Math.atan2(y - handle.y, x - handle.x);
  const turn = clamp(turnTo(thing.gripAngle, angle), -0.34, 0.34);
  thing.gripAngle = Math.abs(turn) < 0.34 ? angle : thing.gripAngle + turn;
  thing.angle += turn;
  thing.turned += turn;
  const notch = handle.type === "key" ? TAU / 4 : TAU;
  const click = Math.floor((thing.angle * 8) / TAU);
  if (click !== thing.click) works.events.push({ type: "ratchet", id: thing.id, x: handle.x, y: handle.y, key: handle.type === "key", who });
  thing.click = click;
  while (Math.abs(thing.turned) >= notch) {
    thing.turned -= Math.sign(thing.turned) * notch;
    fire(works, thing, who);
  }
  return turn;
}

export function letGo(works, thing, who) {
  if (thing.holder !== who) return;
  thing.holder = null;
  thing.press = 0;
  if (handleOf(thing).type === "pull") {
    // A little slack, because recordings are rounded.
    if (thing.pull >= PULL_FULL - 0.5) fire(works, thing, who);
    thing.pull = 0;
  } else if (thing.reachTo) {
    const { x, y } = thing.reachTo;
    const handle = handleOf(thing);
    if (distance(x, y, handle.x, handle.y) >= RULES.carry) {
      thing.fired = works.tick;
      thing.rest = 0;
      works.orders.push({ id: thing.id, who, x, y });
    }
    thing.reachTo = null;
  } else if (thing.trail) {
    const aim = throwOf(thing.trail);
    if (aim) ((thing.aim = aim), fire(works, thing, who));
    thing.trail = null;
  } else if (thing.held !== undefined) {
    if (thing.flashes) fire(works, thing, who);
    thing.held = thing.flashes = 0;
  }
  thing.rubX = thing.rubY = 0;
}

// A stroke counts when the brush turns back after going far enough, in any direction.
function scrub(works, thing, who, x, y) {
  const handle = handleOf(thing);
  thing.rubX = clamp(x - handle.x, -15, 15);
  thing.rubY = clamp(y - handle.y, -15, 15);
  let stroked = false;
  [x, y].forEach((at, axis) => {
    const [far, way] = thing.far[axis];
    const gone = at - far;
    // The first few units only show which way the brush set off.
    if (way === 0 && Math.abs(gone) > 5) thing.far[axis] = [at, Math.sign(gone)];
    else if (gone * way <= -RULES.stroke) {
      stroked = true;
      thing.far[axis] = [at, Math.sign(gone)];
    } else if (gone * way > 0) thing.far[axis] = [at, way];
  });
  if (stroked) fire(works, thing, who);
}

// How far and which way a flick throws, from the fastest stretch of its last few ticks.
export function throwOf(trail) {
  let best = [0, 0];
  for (let i = 3; i < trail.length; i++) {
    const way = [0, 1].map((axis) => (trail[i][axis] - trail[i - 3][axis]) / 3);
    if (Math.hypot(...way) > Math.hypot(...best)) best = way;
  }
  const speed = Math.hypot(...best);
  if (speed < 2.2) return null;
  const far = clamp(speed * 24, ...RULES.throw) / speed;
  return [best[0] * far, best[1] * far];
}

// One pass of the light: every minnow laid on the glass gains one blank copy.
function flash(works, thing, who) {
  const originals = thing.tray.filter((good) => !good.copied);
  thing.flashes++;
  thing.lit = works.tick;
  for (const good of originals) thing.tray.push(copyOf(good));
  works.events.push({ type: "copied", id: thing.id, who, x: thing.x, y: thing.y, count: originals.length });
}

function fire(works, thing, who) {
  const { kind } = thing;
  thing.fired = works.tick;
  const at = { id: thing.id, x: thing.x, y: thing.y, who };
  thing.rest = 0;
  if (kind === "hand") {
    thing.spring = Math.min(RULES.springMax, thing.spring + RULES.springPerTurn / 4);
    works.events.push({ type: "wound", ...at });
  } else if (kind === "school") {
    works.events.push({ type: "rung", ...at });
    works.orders.push({ id: thing.id, who });
  } else if (kind === "mill") {
    works.events.push({ type: "milled", ...at });
    send(works, thing, [plain(THINGS.mill.value * works.multiplier)]);
  } else if (kind === "stamp") {
    works.events.push({ type: "stamped", ...at, count: thing.tray.length });
    send(works, thing, thing.tray.map((good) => ({ ...good, value: good.value * THINGS.stamp.times, stamped: true })));
    thing.tray = [];
  } else if (kind === "laundry") {
    const good = thing.tray.shift();
    works.events.push({ type: "washed", ...at, count: good ? 1 : 0 });
    if (good) send(works, thing, [washed(good)]);
  } else if (kind === "copier") {
    send(works, thing, thing.tray.map((good) => ({ ...good, copied: true })));
    thing.tray = [];
  } else if (kind === "exporter") {
    works.events.push({ type: "flung", ...at, count: thing.tray.length, angle: Math.atan2(thing.aim[1], thing.aim[0]) });
    fling(works, thing);
  } else if (kind === "horn") {
    const count = thing.tray.length;
    const total = thing.tray.reduce((sum, good) => sum + good.value, 0) * count;
    thing.tray = [];
    works.events.push({ type: "tooted", ...at, count });
    if (count) sell(works, total, thing.x, thing.y - 30, count);
  }
}

function sell(works, amount, x, y, count = 1) {
  works.sold += amount;
  works.events.push({ type: "sold", amount, x, y, count });
}

// ---- Goods swimming from one contraption to the next ------------------------

// A minnow is its price and what has been done to it.
export const plain = (value) => ({ value, stamped: false, washes: 0, flown: false, copied: false });
// Copies are paper: blank, so they can be certified again, but they'd never survive a wash.
const copyOf = (good) => ({ ...good, stamped: false, washes: RULES.washes, copied: true });
const washed = (good) => ({ ...good, stamped: false, washes: good.washes + 1 });
const wants = (thing, good) => Boolean(THINGS[thing.kind].wants?.(good));

// The nearest contraption in range that wants this minnow. An auctioneer comes last.
export function nextFor(works, from, good) {
  let best = null;
  let nearest = Infinity;
  for (const other of works.things) {
    const gap = distance(from.x, from.y, other.x, other.y);
    if (other === from || gap > RULES.flow || !wants(other, good)) continue;
    const rank = gap + (THINGS[other.kind].last ? 1000 : 0);
    if (rank < nearest) [best, nearest] = [other, rank];
  }
  return best;
}

// Where a throw comes down, and who's there to catch it.
export function landingOf(works, thing, good) {
  const [dx, dy] = thing.aim;
  const spot = { x: clamp(thing.x + dx, 26, 374), y: clamp(thing.y + dy, 92, 548), to: null };
  let nearest = RULES.catch;
  for (const other of works.things) {
    const gap = distance(spot.x, spot.y, other.x, other.y);
    if (other !== thing && gap < nearest && wants(other, good)) [spot.to, nearest] = [other, gap];
  }
  if (spot.to) [spot.x, spot.y] = [spot.to.x, spot.to.y];
  return spot;
}

function send(works, thing, goods) {
  goods.forEach((good, index) => {
    const to = nextFor(works, thing, good);
    if (!to) return sell(works, good.value, thing.x, thing.y - 24 - index * 3);
    works.goods.push({ ...good, x: thing.x, y: thing.y, to: to.id, wait: index * 4 });
  });
}
function fling(works, thing) {
  thing.tray.forEach((one, index) => {
    const good = { ...one, flown: true };
    const { x, y, to } = landingOf(works, thing, good);
    const far = distance(thing.x, thing.y, x, y);
    good.value *= 1 + far / RULES.flownPer;
    works.goods.push({ ...good, x: thing.x, y: thing.y, to: to?.id ?? null, wait: index * 4, air: { x: thing.x, y: thing.y, toX: x, toY: y, t: 0, long: Math.round(16 + far * 0.13) } });
  });
  thing.tray = [];
}

function moveGoods(works) {
  works.goods = works.goods.filter((good) => {
    if (good.wait > 0) return (good.wait--, true);
    const to = good.to === null ? null : find(works, good.to);
    const { air } = good;
    if (air) {
      const share = ++air.t / air.long;
      good.angle = Math.atan2(air.toY - air.y, air.toX - air.x);
      good.x = air.x + (air.toX - air.x) * share;
      good.y = air.y + (air.toY - air.y) * share;
      if (share < 1) return true;
      works.events.push({ type: "landed", x: good.x, y: good.y, wet: !to });
    }
    if (!to) return (sell(works, good.value, good.x, good.y), false);
    if (!air && distance(good.x, good.y, to.x, to.y) > 26) {
      good.angle = Math.atan2(to.y - good.y, to.x - good.x);
      good.x += Math.cos(good.angle) * 2.6;
      good.y += Math.sin(good.angle) * 2.6;
      return true;
    }
    if (to.tray.length < THINGS[to.kind].tray) {
      const { value, stamped, washes, flown, copied } = good;
      to.tray.push({ value, stamped, washes, flown, copied });
      works.events.push({ type: "trayed", id: to.id, x: to.x, y: to.y });
    } else sell(works, good.value, good.x, good.y);
    return false;
  });
}

// What can leave each contraption, given what arrived.
const leaving = {
  mill: () => [plain(1)],
  stamp: (good) => [{ ...good, stamped: true }],
  laundry: (good) => (good.stamped ? [washed(good)] : []),
  exporter: (good) => [{ ...good, flown: true }],
  copier: (good) => [{ ...good, copied: true }, copyOf(good)],
};
// Every path a minnow could take, as pairs of contraptions.
export function links(works) {
  const found = new Map();
  const seen = new Set();
  const reached = new Set();
  const visit = (thing, good) => {
    const key = [thing.id, good.stamped, good.washes, good.flown, good.copied].join();
    if (seen.has(key)) return;
    seen.add(key);
    reached.add(thing.id);
    const flies = thing.kind === "exporter";
    if (flies && !thing.aim) return;
    for (const out of leaving[thing.kind]?.(good) || []) {
      const to = flies ? landingOf(works, thing, out).to : nextFor(works, thing, out);
      if (!to) continue;
      found.set(`${thing.id}>${to.id}`, { from: thing, to, flies });
      visit(to, out);
    }
  };
  for (const thing of works.things) if (thing.kind === "mill") visit(thing, plain(1));
  // Whatever no mill feeds yet still shows where it would send things.
  for (const thing of works.things) if (!reached.has(thing.id)) visit(thing, { ...plain(1), stamped: thing.kind === "laundry" });
  return [...found.values()];
}

// ---- Spare hands ------------------------------------------------------------

export const rodInReach = (hand) => distance(hand.x, hand.y, ROD.x, ROD.y) <= RULES.reach;
export const inReach = (hand, thing) => {
  const handle = handleOf(thing);
  return thing !== hand && distance(hand.x, hand.y, handle.x, handle.y) <= RULES.reach;
};

// Turns what the player just did into a loop. Each touch is stored relative to
// the handle it touched, so things can be moved without spoiling the lesson.
export function finishTape(works, hand, touches) {
  // A lamp that was let go of too soon isn't worth repeating.
  const real = touches.filter((touch) => touch.points.length && (touch.target !== "lamp" || touch.worked));
  if (!real.length) return false;
  const start = real[0].start;
  const last = real[real.length - 1];
  const end = last.start + last.points.length;
  const first = find(works, real[0].target);
  const final = find(works, last.target);
  const gap = first && final ? distance(handleOf(first).x, handleOf(first).y, handleOf(final).x, handleOf(final).y) : 0;
  const round = (n) => Math.round(n * 10) / 10;
  const turns = {};
  for (const touch of real) if (touch.turned) turns[touch.target] = (turns[touch.target] || 0) + touch.turned / TAU;
  hand.tape = {
    length: end - start + Math.round(clamp(gap / 7, 10, 36)),
    touches: real.map((touch) => ({ target: touch.target, start: touch.start - start, ...(touch.at && { at: touch.at.map(round) }), points: touch.points.map(([x, y]) => [round(x), round(y)]) })),
    turns,
    // Handles that really did their job during the lesson. A tap on a cord isn't a pull.
    worked: Object.fromEntries(real.filter((touch) => touch.worked).map((touch) => [touch.target, true])),
  };
  // Its work is up here, so up here is where it stays.
  if (real.some((touch) => touch.target === "lamp" || THINGS[find(works, touch.target)?.kind]?.tool)) hand.tape.up = true;
  for (const touch of real) {
    const thing = find(works, touch.target);
    if (thing) thing.owner = hand.id;
  }
  hand.t = 0;
  hand.asleep = false;
  hand.spring = Math.max(hand.spring, RULES.springNew);
  return true;
}

// Where a taught hand should be at time t, and which touch it's in the middle of.
export function tapeAt(works, hand, t) {
  const { touches, length } = hand.tape;
  const place = (touch, index) => {
    if (touch.target === "lamp") {
      // With no lamp to hold, it feels about where the last one was.
      const at = hand.lamp || { x: hand.x + touch.at[0], y: hand.y + touch.at[1] };
      return [at.x + touch.points[index][0], at.y + touch.points[index][1]];
    }
    const thing = find(works, touch.target);
    if (!thing) return [hand.x - 20, hand.y];
    const handle = handleOf(thing);
    return [handle.x + touch.points[index][0], handle.y + touch.points[index][1]];
  };
  for (let i = 0; i < touches.length; i++) {
    const touch = touches[i];
    const end = touch.start + touch.points.length;
    if (t >= touch.start && t < end) {
      const [x, y] = place(touch, t - touch.start);
      return { x, y, touch };
    }
    const next = touches[i + 1] || { ...touches[0], start: length, wraps: true };
    if (t >= end && t < next.start) {
      const [ax, ay] = place(touch, touch.points.length - 1);
      const [bx, by] = place(next, 0);
      const part = (t - end + 1) / (next.start - end + 1);
      const ease = part * part * (3 - 2 * part);
      return { x: ax + (bx - ax) * ease, y: ay + (by - ay) * ease, touch: null };
    }
  }
  return { x: hand.x - 20, y: hand.y, touch: null };
}

function runHand(works, hand) {
  const drop = () => {
    const held = hand.gripping && find(works, hand.gripping);
    if (held) letGo(works, held, hand.id);
    hand.gripping = null;
  };
  const drift = (x, y, speed) => {
    hand.hx += (x - hand.hx) * speed;
    hand.hy += (y - hand.hy) * speed;
  };
  if (!hand.tape || hand.spring <= 0) {
    drop();
    return drift(hand.x - 20, hand.y + 2, 0.12);
  }
  // The rod isn't one of the contraptions. rodhand.js plays that tape and moves the glove.
  if (hand.tape.rod) {
    if (!hand.fishing) return drift(hand.x - 20, hand.y, 0.1);
    hand.spring = Math.max(0, hand.spring - 1 / 60);
    if (hand.spring === 0) works.events.push({ type: "rundown", id: hand.id, x: hand.x, y: hand.y });
    return;
  }
  hand.spring = Math.max(0, hand.spring - 1 / 60);
  if (hand.spring === 0) works.events.push({ type: "rundown", id: hand.id, x: hand.x, y: hand.y });
  const now = tapeAt(works, hand, hand.t);
  hand.onLamp = null;
  if (now.touch?.target === "lamp") {
    drop();
    drift(now.x, now.y, 0.4);
    // crew.js decides whether holding it there does anything.
    if (hand.lamp) hand.onLamp = { key: hand.lamp.key, of: now.touch.points.length };
    hand.t = (hand.t + 1) % hand.tape.length;
    return;
  }
  const target = now.touch && find(works, now.touch.target);
  const able = target && target.owner === hand.id && inReach(hand, target);
  if (hand.gripping && (!able || hand.gripping !== target.id || hand.touch !== now.touch.start)) drop();
  if (able && !hand.gripping && grab(works, target, hand.id, now.x, now.y)) {
    hand.gripping = target.id;
    hand.touch = now.touch.start;
  }
  if (now.touch && !able) drift(hand.x - 20, hand.y, 0.1);
  else {
    hand.hx = now.x;
    hand.hy = now.y;
  }
  if (hand.gripping) move(works, target, hand.id, now.x, now.y);
  hand.t = (hand.t + 1) % hand.tape.length;
}

// ---- What still needs a hand ------------------------------------------------

// How much of a spring's use is being wound back by another hand. 1 is enough.
export function keptShare(works, hand) {
  const owner = hand.owner && find(works, hand.owner);
  if (!owner?.tape || !hand.tape || !inReach(owner, hand)) return 0;
  return (Math.abs(owner.tape.turns[hand.id] || 0) * RULES.springPerTurn) / (owner.tape.length / 60);
}
export function isTended(works, thing) {
  if (thing.kind === "hand") return keptShare(works, thing) >= 1;
  const owner = thing.owner && find(works, thing.owner);
  if (!owner?.tape || !inReach(owner, thing)) return false;
  if (thing.kind !== "mill") return Boolean(owner.tape.worked[thing.id]);
  return Math.abs(owner.tape.turns[thing.id] || 0) > 0.2;
}

// Whatever works on the pond itself stays up: the tools, and the hands on them, on a lamp or on the rod.
export const staysUp = (thing) => Boolean(THINGS[thing.kind].tool || thing.tape?.up || thing.tape?.rod);
// Pairs of things joined by a hand.
function held(works) {
  const pairs = [];
  for (const thing of works.things) {
    // Whoever winds a hand that stays up can go down without it.
    const owner = thing.owner && find(works, thing.owner);
    if (!owner?.tape || !inReach(owner, thing) || thing.tape?.rod || (staysUp(thing) && !staysUp(owner))) continue;
    pairs.push([thing, owner]);
  }
  return pairs;
}
// Groups things joined by a hand or by goods, or ordered as one works. A group is ready when
// nothing in it needs the player and nothing in it is still to come.
export function groups(works) {
  const parent = new Map(works.things.map((thing) => [thing.id, thing.id]));
  const top = (id) => (parent.get(id) === id ? id : top(parent.get(id)));
  const join = (a, b) => parent.set(top(a), top(b));
  for (const { from, to } of links(works)) join(from.id, to.id);
  for (const [thing, owner] of held(works)) join(thing.id, owner.id);
  const sets = new Map();
  for (const { id, set } of works.things) if (set) sets.has(set) ? join(id, sets.get(set)) : sets.set(set, id);
  const coming = new Set(works.things.map((thing) => thing.lap?.set));
  // Something looked after by a hand that stays up would be lost without it.
  const free = (thing) => !staysUp(thing) && isTended(works, thing) && !staysUp(find(works, thing.owner));
  const found = new Map();
  for (const thing of works.things) {
    const id = top(thing.id);
    if (!found.has(id)) found.set(id, []);
    found.get(id).push(thing);
  }
  return [...found.values()].map((things) => ({
    things,
    key: things.map((thing) => thing.id).sort((a, b) => a - b).join(),
    x: things.reduce((sum, thing) => sum + thing.x, 0) / things.length,
    y: things.reduce((sum, thing) => sum + thing.y, 0) / things.length,
    // Without a mill there's nothing to certify or sell, however well it's all looked after.
    ready: things.some((thing) => thing.kind === "mill") && things.some((thing) => thing.kind === "hand") && things.every(free) && !things.some((thing) => thing.set && coming.has(thing.set)),
  }));
}

export const holdsLamps = (works) => works.things.filter((thing) => thing.tape?.up && thing.tape.touches.some((touch) => touch.target === "lamp"));
// Where a finished group's lamp floats: as near its middle as it can be without covering a
// handle, and rather on the side where a hand that holds lamps can get at it.
export function lampFor(works, group, lamps = []) {
  let best = null;
  const keepers = holdsLamps(works);
  const handles = works.things.map((thing) => ({ handle: handleOf(thing), glove: thing.kind === "hand" && { x: thing.x - 20, y: thing.y } }));
  for (let y = POND.top - 10; y <= POND.bottom + 30; y += 8) {
    for (let x = POND.left - 10; x <= POND.right + 10; x += 8) {
      if (best && distance(x, y, group.x, group.y) >= best.gap) continue;
      const near = !keepers.length || keepers.some((hand) => distance(x, y, hand.x, hand.y) < RULES.lampReach - 6);
      const gap = distance(x, y, group.x, group.y) + (near ? 0 : 80);
      if (best && gap >= best.gap) continue;
      const clear = handles.every(({ handle, glove }) => distance(x, y, handle.x, handle.y) > handle.r + 32 && (!glove || distance(x, y, glove.x, glove.y) > 46));
      if (clear && lamps.every((lamp) => distance(x, y, lamp.x, lamp.y) > 58)) best = { x, y, gap };
    }
  }
  return best || { x: group.x, y: group.y };
}

// Runs a finished group by itself to learn what it earns a second.
export function measure(things, multiplier) {
  const works = createWorks(multiplier);
  works.things = structuredClone(things);
  for (const thing of works.things) {
    thing.holder = null;
    thing.gripping = null;
    if (thing.kind === "hand") thing.spring = RULES.springMax;
  }
  const run = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) {
      tickWorks(works, true);
      works.events.length = 0;
    }
  };
  run(20);
  works.sold = 0;
  run(120);
  return works.sold / 120;
}

// ---- One tick ---------------------------------------------------------------

export function tickWorks(works, alone = false) {
  works.tick++;
  for (const thing of works.things) {
    thing.rest++;
    if (thing.kind === "hand") runHand(works, thing);
  }
  moveGoods(works);
  if (!alone) settle(works);
}

// The open water nearest a point, for something that has to go somewhere. Returns null
// if there's none within `far`. Crowded things may touch, but not cover each other.
function openWater(works, thing, x, y, far) {
  for (let r = 0; r <= far; r += 6) {
    const steps = r ? Math.ceil(r / 1.6) : 1;
    for (let i = 0; i < steps; i++) {
      const spot = { x: x + Math.cos((i / steps) * TAU) * r, y: y + Math.sin((i / steps) * TAU) * r };
      if (spot.x < POND.left || spot.x > POND.right || spot.y < POND.top || spot.y > POND.bottom) continue;
      const clear = works.things.every((other) => {
        const at = other.glide || other;
        return other === thing || apart({ kind: thing.kind, ...spot }, { kind: other.kind, x: at.x, y: at.y });
      });
      if (clear) return spot;
    }
  }
  return null;
}
// Something was put down where there's no room. It slides to open water close by, or,
// in a full pond, trades places with what it landed on.
export function putDown(works, thing, from) {
  thing.loose = works.tick;
  const x = clamp(thing.x, POND.left, POND.right);
  const y = clamp(thing.y, POND.top, POND.bottom);
  const cover = (other) => THINGS[other.kind].radius + THINGS[thing.kind].radius - distance(x, y, other.x, other.y);
  const under = works.things.filter((other) => other !== thing && cover(other) > 8).sort((a, b) => cover(b) - cover(a))[0];
  if (!under) return;
  const spot = openWater(works, thing, x, y, 96);
  if (spot) return void (thing.glide = spot);
  thing.glide = { x: under.x, y: under.y };
  under.glide = { ...from };
}

// Something delivered where there's no room slides to the nearest open water.
export function makeRoom(works, thing) {
  const under = works.things.some((other) => other !== thing && !apart(thing, other));
  if (under) thing.glide = openWater(works, thing, thing.x, thing.y, 520);
}

// Floating things nudge each other apart, and come to rest. `loose` is the tick a thing was last put down.
function settle(works) {
  const { things } = works;
  for (const thing of things) {
    if (!thing.glide || thing.dragged) continue;
    const { x, y } = thing.glide;
    thing.x += (x - thing.x) * 0.16;
    thing.y += (y - thing.y) * 0.16;
    if (distance(thing.x, thing.y, x, y) < 0.8) ((thing.glide = null), (thing.loose = works.tick));
  }
  for (const thing of things) thing.covered = false;
  for (let i = 0; i < things.length; i++) {
    const a = things[i];
    for (let j = i + 1; j < things.length; j++) {
      const b = things[j];
      if (a.dragged || b.dragged || a.glide || b.glide) continue;
      const room = THINGS[a.kind].radius + THINGS[b.kind].radius;
      const gap = distance(a.x, a.y, b.x, b.y);
      if (gap >= room || apart(a, b)) continue;
      if (gap < room - 16) (a.loose > b.loose ? a : b).covered = true;
      const angle = gap > 0.01 ? Math.atan2(b.y - a.y, b.x - a.x) : i + j;
      const push = Math.min(4, Math.max(0, room - TOUCH - gap) * 0.25 + 0.2);
      // Whatever was just put down makes way. What was already there stays put.
      const [moveA, moveB] = a.loose === b.loose ? [0.5, 0.5] : a.loose > b.loose ? [1, 0] : [0, 1];
      a.x -= Math.cos(angle) * push * moveA * 2;
      a.y -= Math.sin(angle) * push * moveA * 2;
      b.x += Math.cos(angle) * push * moveB * 2;
      b.y += Math.sin(angle) * push * moveB * 2;
    }
  }
  for (const thing of things) {
    // Wedged on top of something for a second: go and find some room.
    thing.wedged = thing.covered ? (thing.wedged || 0) + 1 : 0;
    if (thing.wedged > 60) ((thing.glide = openWater(works, thing, thing.x, thing.y, 520)), (thing.wedged = 0));
    if (thing.dragged) continue;
    thing.x = clamp(thing.x, POND.left, POND.right);
    thing.y = clamp(thing.y, POND.top, POND.bottom);
  }
}
