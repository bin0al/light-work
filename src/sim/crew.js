// What works the pond instead of the minnows: the floating tackle box, the night school,
// the ditto machine, and hands that hold lamps. All of it repeats something the player
// did, and the pattern is always a works the player finished.
import { RULES, THINGS } from "../data/things.js";
import { deliver, priceFor, PUSH, readyGroups, roomLeft, sink } from "./game.js";
import { money } from "../format.js";
import { find, groups, handleOf, inReach, makeRoom } from "./works.js";
import { layOut } from "./room.js";
import { distance } from "./rng.js";

// A works is bought as a set: only its own parts make each other dearer, not what floats already.
export const partPrice = (game, parts, i) => priceFor(game, parts[i].kind, parts.slice(0, i).filter((part) => part.kind === parts[i].kind).length);
export const setPrice = (game, parts) => parts.reduce((sum, _, i) => sum + partPrice(game, parts, i), 0);
const short = (game, price) => `${money(Math.ceil(price - game.money))} short`;

// Water promised to pieces that are still to come.
const promised = (game) => game.works.things.flatMap(({ lap }) => (lap ? lap.parts.slice(lap.next) : []));

// Either the pond holds no more things, or there's nowhere wide enough.
function tooFull(game, parts, tool) {
  const left = roomLeft(game) - promised(game).length;
  if (parts <= left && tool.waits) return "waiting for room";
  return parts <= left ? "no gap big enough" : left > 0 ? `only ${left} more will float` : "nothing more will float";
}

// Looking for room takes a while, so a pond found full isn't searched again until it changes.
function search(game, tool, parts, near, who) {
  const taken = promised(game);
  if (parts.length > roomLeft(game) - taken.length) return null;
  // While a works is waiting to be sunk by a hand, another hand would rather wait for its water than
  // put something where nobody could reach the lamp.
  const picky = who === "hand" && readyGroups(game).some((group) => !group.kept && lampHand(game, group));
  const look = [picky, ...game.works.things.map((thing) => `${Math.round(thing.x)},${Math.round(thing.y)}`), taken.length, parts.map((part) => part.id)].join();
  if (tool.full === look) return null;
  const laid = layOut(game.works, parts, near, taken, picky);
  tool.full = laid ? null : look;
  tool.waits = picky && !laid;
  return laid;
}

// ---- The floating tackle box ------------------------------------------------

// The newest finished works that fits, laid around the spot where the drawer was let go.
function newLap(game, box, near, who) {
  if (!game.sunk.length) return { why: "nothing has sunk yet" };
  const old = game.sunk.findLast((works) => works.things.length <= roomLeft(game) - promised(game).length);
  const laid = old && search(game, box, old.things.toSorted((a, b) => a.id - b.id), near, who === "player" ? who : "hand");
  return laid ? { lap: { parts: laid.map(({ id, kind, x, y }) => ({ id, kind, x, y })), next: 0, set: game.works.nextId } } : { why: tooFull(game, game.sunk.at(-1).things.length, box) };
}
function orderBox(game, box, { who, x, y }) {
  const { lap, why } = box.lap ? { lap: box.lap } : newLap(game, box, { x, y }, who);
  if (!lap) return why;
  // A hand saves up for the whole works before it starts. The player can go piece by piece.
  const price = partPrice(game, lap.parts, lap.next);
  const needed = who === "player" || lap.next ? price : setPrice(game, lap.parts);
  if (game.money < needed) return short(game, needed);
  if (!roomLeft(game)) return tooFull(game, 1, box);
  const part = lap.parts[lap.next];
  const thing = deliver(game, part.kind, part.x, part.y, price, game.events);
  // It knows which old part it stands in for, so the night school can tell what to teach it.
  Object.assign(thing, { was: part.id, set: lap.set });
  game.events.push({ type: "pulled", id: box.id, x: box.x, y: box.y, who, price });
  makeRoom(game.works, thing);
  lap.next++;
  box.lap = lap.next < lap.parts.length ? lap : null;
  return "";
}

// ---- The night school -------------------------------------------------------

// Every lesson that's been given and is still being repeated, afloat or below.
function lessons(game) {
  const list = [];
  const add = (hand, things) => {
    const { tape } = hand;
    if (!tape || tape.rod || tape.up) return;
    const targets = [...new Set(tape.touches.map((touch) => touch.target))].map((id) => things.find((thing) => thing.id === id));
    if (targets.every(Boolean)) list.push({ tape, of: hand.id, needs: targets.map((thing) => ({ id: thing.id, kind: thing.kind, x: thing.x - hand.x, y: thing.y - hand.y })) });
  };
  for (const hand of game.works.things) add(hand, game.works.things);
  for (const old of game.sunk.toReversed()) for (const hand of old.things) add(hand, old.things);
  return list;
}
const onOrder = (works, set) => works.things.some(({ lap }) => lap?.set === set);
// A piece of a works that was ordered waits for the works' own hands. Once they've learned, anybody
// may have it. The player doesn't have to wait for the rest of an order, but a hand does.
const spokenFor = (works, thing, hand, who) =>
  Boolean(thing.was) && thing.set !== hand.set && ((who !== "player" && onOrder(works, thing.set)) || works.things.some((other) => other.kind === "hand" && other !== thing && other.set === thing.set && !other.tape));
// Gives every touch of a lesson the matching thing here, or nothing if one is missing or taken.
function suits(works, hand, { needs, of }, who) {
  const ids = {};
  if (hand.was) {
    // Made from a works that sank: its own old lesson comes first, once everything in it is here.
    const own = of === hand.was && needs.every((need) => {
      const thing = works.things.find((one) => one.was === need.id && one.set === hand.set);
      if (thing && inReach(hand, thing)) ids[need.id] = thing.id;
      return ids[need.id];
    });
    if (own) return { ids, off: -1000 };
    if (who !== "player" && onOrder(works, hand.set)) return null;
    for (const id of Object.keys(ids)) delete ids[id];
  }
  let off = 0;
  for (const need of needs) {
    let best = null;
    for (const thing of works.things) {
      const owner = thing.owner && find(works, thing.owner);
      if (thing === hand || spokenFor(works, thing, hand, who) || thing.kind !== need.kind || owner?.tape || Object.values(ids).includes(thing.id) || !inReach(hand, thing)) continue;
      const gap = distance(hand.x + need.x, hand.y + need.y, thing.x, thing.y);
      // A hand only teaches what stands where it stood. A blank hand put somewhere new is being saved for something.
      if (who !== "player" && gap > RULES.fits) continue;
      if (!best || gap < best.gap) best = { thing, gap };
    }
    if (!best) return null;
    ids[need.id] = best.thing.id;
    off += best.gap;
  }
  return { ids, off };
}
function retarget(tape, ids) {
  const keys = (table) => Object.fromEntries(Object.entries(table).map(([id, value]) => [ids[id] ?? id, value]));
  return { ...tape, touches: tape.touches.map((touch) => ({ ...touch, target: ids[touch.target] ?? touch.target })), turns: keys(tape.turns), worked: keys(tape.worked) };
}
function ringSchool(game, school, { who }) {
  const { works } = game;
  const blank = works.things.filter((thing) => thing.kind === "hand" && !thing.tape && !thing.arrive && !thing.dragged && !thing.glide && game.lesson?.hand !== thing.id);
  if (!blank.length) return who === "player" ? "no blank hands" : "";
  blank.sort((a, b) => distance(a.x, a.y, school.x, school.y) - distance(b.x, b.y, school.x, school.y));
  const known = lessons(game);
  for (const hand of blank) {
    let best = null;
    for (const lesson of known) {
      const match = suits(works, hand, lesson, who);
      // The lesson that leaves the least undone, then the one that fits best.
      const score = match && match.off - lesson.needs.length * 200;
      if (match && (!best || score < best.score)) best = { lesson, score, ids: match.ids };
    }
    if (!best) continue;
    hand.tape = retarget(best.lesson.tape, best.ids);
    for (const id of Object.values(best.ids)) find(works, id).owner = hand.id;
    Object.assign(hand, { t: 0, asleep: false, spring: Math.max(hand.spring, RULES.springNew) });
    game.events.push({ type: "schooled", id: hand.id, x: hand.x, y: hand.y, fromX: school.x, fromY: school.y, who });
    return "";
  }
  return missing(works, blank, known, who);
}
// What the blank hand closest to learning something is still without.
function missing(works, blank, known, who) {
  if (!known.length) return "no lessons yet";
  const lacks = blank.flatMap((hand) => known.map(({ needs }) => {
    const near = works.things.filter((thing) => thing !== hand && !spokenFor(works, thing, hand, who) && !find(works, thing.owner)?.tape && inReach(hand, thing)).map((thing) => thing.kind);
    return needs.map((need) => need.kind).filter((kind) => !near.includes(kind) || !near.splice(near.indexOf(kind), 1));
  }));
  const [kind] = lacks.sort((a, b) => a.length - b.length)[0];
  return kind ? `no idle ${THINGS[kind].name} in reach` : "no lesson fits";
}

// ---- The ditto machine ------------------------------------------------------

// The works under the pen, as something that can be made again.
function trace(works, x, y, self) {
  const near = works.things.filter((thing) => thing !== self && distance(x, y, thing.x, thing.y) < THINGS[thing.kind].radius + 16).sort((a, b) => distance(x, y, a.x, a.y) - distance(x, y, b.x, b.y))[0];
  if (!near) return null;
  const group = groups(works).find(({ things }) => things.includes(near)).things;
  // Something ordered or copied as one works is still one, whoever it feeds by now, as long as its own
  // hands do all the work in it. Pieces that other hands look after belong with those hands.
  const whole = (set) => Boolean(set) && group.every((thing) => thing.set !== set || find(works, thing.owner)?.set === set);
  const crew = group.filter((thing) => (whole(near.set) ? thing.set === near.set : !whole(thing.set))).sort((a, b) => a.id - b.id);
  const middle = { x: crew.reduce((sum, thing) => sum + thing.x, 0) / crew.length, y: crew.reduce((sum, thing) => sum + thing.y, 0) / crew.length };
  return crew.map(({ id, kind, x, y, tape, aim, owner }) => ({ id, kind, x: x - middle.x, y: y - middle.y, ...(tape && !tape.rod && { tape }), ...(aim && { aim }), ...(owner && { owner }) }));
}
// The player's pen says what to copy. A hand's goes on copying that, even once it has sunk.
function dittoPlan(game, ditto, who, x, y) {
  const parts = who === "player" ? trace(game.works, x, y, ditto) : ditto.pattern;
  if (!parts) return { why: "nothing there to copy" };
  const price = setPrice(game, parts);
  const laid = search(game, ditto, parts, { x, y }, who === "player" ? who : "hand");
  return { parts, price, laid, why: laid ? (game.money < price ? short(game, price) : "") : tooFull(game, parts.length, ditto) };
}
function orderDitto(game, ditto, { who, x, y }) {
  const { parts, laid, why } = dittoPlan(game, ditto, who, x, y);
  if (parts) ditto.pattern = parts;
  if (why) return why;
  const prices = parts.map((_, i) => partPrice(game, parts, i));
  const ids = {};
  const set = game.works.nextId;
  const made = parts.map((part, i) => {
    const thing = deliver(game, part.kind, laid[i].x, laid[i].y, prices[i], game.events);
    ids[part.id] = thing.id;
    thing.set = set;
    return thing;
  });
  made.forEach((thing, i) => {
    const { tape, aim, owner } = parts[i];
    if (aim) thing.aim = aim;
    thing.owner = ids[owner] ?? null;
    if (tape) Object.assign(thing, { tape: retarget(tape, ids), asleep: false, spring: RULES.springNew });
  });
  game.events.push({ type: "dittoed", x, y, parts: parts.length, who });
  return "";
}

// ---- Orders and lamps -------------------------------------------------------

const ORDERS = { box: orderBox, school: ringSchool, ditto: orderDitto };
export function tickOrders(game) {
  // The bell only complains for a while. What the others say stays true until something changes.
  for (const thing of game.works.things) if (thing.kind === "school" && thing.note && game.tick - thing.noted > 900) thing.note = "";
  for (const order of game.works.orders.splice(0)) {
    const tool = find(game.works, order.id);
    if (!tool) continue;
    // Why nothing happened stays written on it until something does.
    tool.note = ORDERS[tool.kind](game, tool, order);
    tool.noted = game.tick;
    if (tool.note) game.events.push({ type: "refused", id: tool.id, x: tool.x, y: tool.y, who: order.who, why: tool.note });
  }
}

// What letting go here would do, for drawing it.
export function preview(game, tool) {
  if (!tool.reachTo) return null;
  const { x, y } = tool.reachTo;
  const handle = handleOf(tool);
  if (distance(x, y, handle.x, handle.y) < RULES.carry) return null;
  if (tool.kind === "ditto") {
    const { parts, price, laid, why } = dittoPlan(game, tool, tool.holder === "player" ? "player" : "hand", x, y);
    return { from: parts, parts: laid, price, why, next: null };
  }
  const { lap, why } = tool.lap ? { lap: tool.lap } : newLap(game, tool, { x, y }, tool.holder);
  if (!lap) return { why };
  const price = partPrice(game, lap.parts, lap.next);
  return { parts: lap.parts, next: lap.next, price, why: game.money < price ? short(game, price) : "" };
}

const lampTouch = (hand) => hand.tape?.up && hand.tape.touches.find((touch) => touch.target === "lamp");
// The hand that would see to this lamp, if there is one.
export const lampHand = (game, group) => game.works.things.find((hand) => hand.kind === "hand" && lampTouch(hand) && hand.spring > 0 && distance(hand.x, hand.y, group.lamp.x, group.lamp.y) <= RULES.lampReach);

export function tickLampHands(game) {
  const ready = readyGroups(game);
  for (const hand of game.works.things) {
    const touch = hand.kind === "hand" && lampTouch(hand);
    if (!touch) continue;
    const pushing = game.push?.by === hand.id;
    if (!pushing) {
      // Whichever has waited long enough, or soonest will have. Then the nearest to where it was shown one.
      const wait = (group) => Math.max(0, RULES.savor - (game.tick - group.since));
      const gap = (group) => distance(hand.x + touch.at[0], hand.y + touch.at[1], group.lamp.x, group.lamp.y);
      const [group] = ready.filter((one) => !one.kept && distance(hand.x, hand.y, one.lamp.x, one.lamp.y) <= RULES.lampReach).sort((a, b) => wait(a) - wait(b) || gap(a) - gap(b));
      hand.lamp = group ? { ...group.lamp, key: group.key } : null;
    }
    const group = hand.onLamp && ready.find((one) => one.key === hand.onLamp.key);
    if (!group || (game.push && !pushing)) continue;
    // Never in the middle of something the player is doing, and never before it's been seen.
    const busy = game.lesson || group.kept || group.things.some((thing) => thing.dragged || thing.holder === "player");
    if (busy || game.tick - group.since < RULES.savor) continue;
    if (!pushing) game.events.push({ type: "pushing", ...group.lamp, by: hand.id });
    game.push = { key: group.key, t: (pushing ? game.push.t : 0) + 1, at: game.tick, by: hand.id };
    if (game.push.t < Math.min(PUSH, hand.onLamp.of - 4)) continue;
    game.push = null;
    hand.lamp = hand.onLamp = null;
    // Looked at once more, in case something changed in the last few ticks.
    const still = groups(game.works).find((one) => one.ready && one.key === group.key);
    if (still) sink(game, still, hand.id);
    return;
  }
}
