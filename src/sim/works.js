// Contraptions, goods and spare hands. The player's finger and a spare hand
// work handles through the same three functions: grab, move, letGo.
import { RULES, THINGS } from "../data/things.js";
import { clamp, distance, turnTo } from "./rng.js";

const TAU = Math.PI * 2;
const PULL_FULL = 52;
export const POND = { left: 46, right: 354, top: 118, bottom: 520 };

export function createWorks(multiplier = 1) {
  return { things: [], goods: [], nextId: 1, multiplier, sold: 0, events: [], tick: 0 };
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
  }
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
  }
}

function fire(works, thing, who) {
  const { kind } = thing;
  thing.fired = works.tick;
  const at = { id: thing.id, x: thing.x, y: thing.y, who };
  thing.rest = 0;
  if (kind === "hand") {
    thing.spring = Math.min(RULES.springMax, thing.spring + RULES.springPerTurn / 4);
    works.events.push({ type: "wound", ...at });
  } else if (kind === "mill") {
    works.events.push({ type: "milled", ...at });
    send(works, thing, [THINGS.mill.value * works.multiplier]);
  } else if (kind === "stamp") {
    works.events.push({ type: "stamped", ...at, count: thing.tray.length });
    send(works, thing, thing.tray.map((value) => value * THINGS.stamp.times));
    thing.tray = [];
  } else if (kind === "horn") {
    const count = thing.tray.length;
    const total = thing.tray.reduce((sum, value) => sum + value, 0) * count;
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

export function nextFor(works, thing) {
  for (const kind of THINGS[thing.kind].sendsTo || []) {
    let best = null;
    let nearest = RULES.flow;
    for (const other of works.things) {
      const gap = distance(thing.x, thing.y, other.x, other.y);
      if (other.kind === kind && gap <= nearest) [best, nearest] = [other, gap];
    }
    if (best) return best;
  }
  return null;
}

function send(works, thing, values) {
  const to = nextFor(works, thing);
  values.forEach((value, index) => {
    if (!to) return sell(works, value, thing.x, thing.y - 24 - index * 3);
    works.goods.push({ value, x: thing.x, y: thing.y, to: to.id, wait: index * 4, stamped: thing.kind === "stamp" });
  });
}

function moveGoods(works) {
  works.goods = works.goods.filter((good) => {
    if (good.wait > 0) return (good.wait--, true);
    const to = find(works, good.to);
    if (!to) return (sell(works, good.value, good.x, good.y), false);
    const gap = distance(good.x, good.y, to.x, to.y);
    if (gap > 26) {
      good.angle = Math.atan2(to.y - good.y, to.x - good.x);
      good.x += Math.cos(good.angle) * 2.6;
      good.y += Math.sin(good.angle) * 2.6;
      return true;
    }
    if (to.tray.length < THINGS[to.kind].tray) {
      to.tray.push(good.value);
      works.events.push({ type: "trayed", id: to.id, x: to.x, y: to.y });
    } else sell(works, good.value, good.x, good.y);
    return false;
  });
}

// ---- Spare hands ------------------------------------------------------------

export const inReach = (hand, thing) => {
  const handle = handleOf(thing);
  return thing !== hand && distance(hand.x, hand.y, handle.x, handle.y) <= RULES.reach;
};

// Turns what the player just did into a loop. Each touch is stored relative to
// the handle it touched, so things can be moved without spoiling the lesson.
export function finishTape(works, hand, touches) {
  const real = touches.filter((touch) => touch.points.length);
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
    touches: real.map((touch) => ({ target: touch.target, start: touch.start - start, points: touch.points.map(([x, y]) => [round(x), round(y)]) })),
    turns,
    // Handles that really did their job during the lesson. A tap on a cord isn't a pull.
    worked: Object.fromEntries(real.filter((touch) => touch.worked).map((touch) => [touch.target, true])),
  };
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
  hand.spring = Math.max(0, hand.spring - 1 / 60);
  if (hand.spring === 0) works.events.push({ type: "rundown", id: hand.id, x: hand.x, y: hand.y });
  const now = tapeAt(works, hand, hand.t);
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

// Groups things joined by a hand or by goods. A group is ready when nothing in it needs the player.
export function groups(works) {
  const parent = new Map(works.things.map((thing) => [thing.id, thing.id]));
  const top = (id) => (parent.get(id) === id ? id : top(parent.get(id)));
  const join = (a, b) => parent.set(top(a), top(b));
  for (const thing of works.things) {
    const next = nextFor(works, thing);
    if (next) join(thing.id, next.id);
    const owner = thing.owner && find(works, thing.owner);
    if (owner?.tape && inReach(owner, thing)) join(thing.id, owner.id);
  }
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
    ready: things.some((thing) => thing.kind === "mill") && things.some((thing) => thing.kind === "hand") && things.every((thing) => isTended(works, thing)),
  }));
}

// Where a finished group's lamp floats: as near its middle as it can be without covering a handle.
export function lampFor(works, group) {
  let best = null;
  for (let y = POND.top - 10; y <= POND.bottom + 30; y += 8) {
    for (let x = POND.left - 10; x <= POND.right + 10; x += 8) {
      const clear = works.things.every((thing) => {
        const handle = handleOf(thing);
        return distance(x, y, handle.x, handle.y) > handle.r + 32 && (thing.kind !== "hand" || distance(x, y, thing.x - 20, thing.y) > 46);
      });
      const gap = distance(x, y, group.x, group.y);
      if (clear && (!best || gap < best.gap)) best = { x, y, gap };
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

// Floating things nudge each other apart, and come to rest. `loose` is the tick a thing was last put down.
function settle(works) {
  const { things } = works;
  for (let i = 0; i < things.length; i++) {
    const a = things[i];
    for (let j = i + 1; j < things.length; j++) {
      const b = things[j];
      if (a.dragged || b.dragged) continue;
      const room = THINGS[a.kind].radius + THINGS[b.kind].radius;
      const gap = distance(a.x, a.y, b.x, b.y);
      if (gap >= room - 0.5) continue;
      const angle = gap > 0.01 ? Math.atan2(b.y - a.y, b.x - a.x) : i + j;
      const push = Math.min(4, (room - gap) * 0.25 + 0.2);
      // Whatever was just put down makes way. What was already there stays put.
      const [moveA, moveB] = a.loose === b.loose ? [0.5, 0.5] : a.loose > b.loose ? [1, 0] : [0, 1];
      a.x -= Math.cos(angle) * push * moveA * 2;
      a.y -= Math.sin(angle) * push * moveA * 2;
      b.x += Math.cos(angle) * push * moveB * 2;
      b.y += Math.sin(angle) * push * moveB * 2;
    }
  }
  for (const thing of things) {
    thing.x = clamp(thing.x, POND.left, POND.right);
    thing.y = clamp(thing.y, POND.top, POND.bottom);
  }
}
