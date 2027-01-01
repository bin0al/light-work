// The whole game state and its one entry point, tickGame(game, pointers).
// A pointer is { id, x, y, down, by }: a finger (by "touch"), the mouse, or the keyboard's stand-in.
import { RULES, SHOP_ORDER, THINGS, TOOL_ORDER } from "../data/things.js";
import { aimRod, createFishing, pressRod, releaseRod, tickFishing, WATER } from "./fishing.js";
import { addThing, calm, createWorks, find, finishTape, grab, groups, handleOf, inReach, lampFor, links, letGo, measure, move, POND, putDown, ROD, rodInReach, tickWorks } from "./works.js";
import { handOnRod, learnRod, takeRod, tickRodHand } from "./rodhand.js";
import { lampHand, tickLampHands, tickOrders } from "./crew.js";
import { clamp, distance, random } from "./rng.js";

const CAT = { x: 228, y: 622 };
const IDLE_END = 130; // ticks without a touch that end a lesson
const IDLE_KEPT = 26; // the longest pause between touches that goes on the tape
// A finger hides what it points at, so it gets help the mouse doesn't need: near misses
// count, holding still picks a thing up by its handle, and what's carried rides above it.
const HOLD = 26; // ticks of holding still that pick a thing up
const STILL = 9; // how far a finger wanders without meaning to
const SLIDE = 20; // how far off a button or a lid it slides to pick the thing up
const NEAR = 13; // how far outside a thing still counts as on it
const THUMB = 46; // and nothing is a smaller target than this
const RAISE = 46; // how far above the finger a carried thing's middle rides
export const PUSH = 55; // ticks of holding the lamp to push a works under

export function createGame(seed = 1) {
  return {
    seed: seed >>> 0,
    tick: 0,
    money: 0,
    earned: { fishing: 0, hands: 0, sunk: 0 },
    bought: {},
    fishing: createFishing(),
    works: createWorks(),
    sunk: [],
    groups: [],
    lesson: null,
    push: null,
    carry: null, // what the arrow keys are moving
    pointers: {},
    surfaceRate: 0,
    sales: [], // what was sold in each of the last ten seconds
    events: [],
    queued: [], // from taps on the HTML layer, which happen between ticks
  };
}

// ---- Money ------------------------------------------------------------------

export const sunkRate = (game) => game.sunk.reduce((sum, works) => sum + works.rate, 0);
export const multiplierOf = (game) => Math.min(RULES.most, game.sunk.reduce((product, works) => product * works.parts, 1));

// How many times dearer everything got when this works sank.
const stepOf = ({ step }, i) => step ?? RULES.priceStep(i + 1);
export function priceFor(game, kind, already = game.works.things.filter((thing) => thing.kind === kind).length) {
  const { price, growth } = THINGS[kind];
  return Math.ceil(price * growth ** already * Math.min(RULES.most, game.sunk.reduce((total, works, i) => total * stepOf(works, i), 1)));
}
// The tackle box shows what was bought before, and the next thing once it's nearly affordable.
export function shopList(game) {
  if (!game.fishing.total) return [];
  const list = [];
  for (const kind of SHOP_ORDER) {
    const seen = game.bought[kind] || list.length === 0 || (game.seen?.[kind] ?? false) || game.money >= priceFor(game, kind) * 0.4;
    if (!seen) break;
    game.seen = { ...game.seen, [kind]: true };
    list.push({ kind, price: priceFor(game, kind), afford: game.money >= priceFor(game, kind) });
  }
  // What works the pond itself is only offered once there's a works to do it with.
  for (const kind of TOOL_ORDER) {
    if (game.sunk.length < THINGS[kind].after || !(game.bought[kind] || game.seen?.[kind] || game.money >= priceFor(game, kind) * 0.4)) break;
    game.seen = { ...game.seen, [kind]: true };
    list.push({ kind, price: priceFor(game, kind), afford: game.money >= priceFor(game, kind) });
  }
  return list;
}
// How much of the castable water has a contraption on it, where a float would only clonk.
export function coverage(game) {
  let [covered, all] = [0, 0];
  for (let y = WATER.top; y <= WATER.bottom - 30; y += 6) for (let x = WATER.left; x <= WATER.right; x += 6) {
    all++;
    if (game.works.things.some((thing) => distance(x, y, thing.x, thing.y) < THINGS[thing.kind].radius + 5)) covered++;
  }
  return covered / all;
}
export const roomLeft = (game) => 24 - game.works.things.length;
export const hasRoom = (game) => roomLeft(game) > 0;

export function buy(game, kind) {
  const price = priceFor(game, kind);
  if (game.money < price || !hasRoom(game)) return null;
  const { x, y } = freeSpot(game, THINGS[kind].radius);
  return deliver(game, kind, x, y, price, game.queued);
}
export function deliver(game, kind, x, y, price, events) {
  game.money -= price;
  game.bought[kind] = (game.bought[kind] || 0) + 1;
  const thing = addThing(game.works, kind, x, y);
  thing.arrive = 50;
  thing.paid = price;
  events.push({ type: "bought", kind, id: thing.id, x, y });
  return thing;
}

// Dragged onto the tackle box, a thing goes back for exactly what it cost. A full pond
// can always be changed, and nothing is gained by hoarding.
export const overBox = (x, y) => x > 296 && y > 596;
export function putBack(game, id) {
  const thing = find(game.works, id);
  if (!thing || game.lesson) return false;
  const refund = thing.paid ?? THINGS[thing.kind].price;
  const held = thing.gripping && find(game.works, thing.gripping);
  if (held) letGo(game.works, held, thing.id);
  game.works.things = game.works.things.filter((one) => one !== thing);
  game.money += refund;
  game.queued.push({ type: "putback", kind: thing.kind, x: 340, y: 610, refund });
  return true;
}

// The open water nearest the middle, so new things land within reach of old ones.
function freeSpot(game, radius) {
  const { things } = game.works;
  const cx = things.length ? things.reduce((sum, thing) => sum + thing.x, 0) / things.length : 200;
  const cy = things.length ? things.reduce((sum, thing) => sum + thing.y, 0) / things.length : 360;
  let best = { x: 200, y: 330, score: Infinity };
  for (let y = POND.top; y <= POND.bottom - 20; y += 14) {
    for (let x = POND.left; x <= POND.right; x += 14) {
      const crowd = things.reduce((sum, thing) => sum + Math.max(0, THINGS[thing.kind].radius + radius + 4 - distance(x, y, thing.x, thing.y)), 0);
      const score = crowd * 50 + distance(x, y, cx, cy);
      if (score < best.score) best = { x, y, score };
    }
  }
  return { x: best.x + random(game), y: best.y + random(game) };
}

// ---- Lessons ----------------------------------------------------------------

export function startLesson(game, id) {
  const hand = find(game.works, id);
  if (!hand || hand.kind !== "hand") return;
  game.lesson = { hand: id, t: 0, started: false, touches: [], open: null, idle: 0 };
  hand.spring = Math.max(hand.spring, 0);
  hand.pausedTape = hand.tape;
  hand.tape = null;
  game.events.push({ type: "lesson", x: hand.x, y: hand.y });
}
export function endLesson(game) {
  const { lesson, works } = game;
  if (!lesson) return;
  const hand = find(works, lesson.hand);
  if (lesson.open) {
    const thing = find(works, lesson.open.target);
    if (thing) ((thing.fired = -1), letGo(works, thing, "player"), (lesson.open.worked ||= thing.fired > 0));
  }
  game.lesson = null;
  const learned = lesson.started && (lesson.rod ? learnRod(game, hand, lesson.touches, lesson.t) : finishTape(works, hand, lesson.touches));
  if (!learned) hand.tape = hand.pausedTape;
  delete hand.pausedTape;
  game.events.push({ type: learned ? "learned" : "unlearned", x: hand.x, y: hand.y, id: hand.id });
}

// ---- Sinking ----------------------------------------------------------------

export const readyGroups = (game) => game.groups.filter((group) => group.ready);

// Works out again what belongs together, and hangs a lamp over whatever is finished.
export function regroup(game) {
  const before = new Map(game.groups.map((group) => [group.key, group]));
  game.groups = groups(game.works);
  const lamps = [];
  for (const group of readyGroups(game)) {
    group.lamp = lampFor(game.works, group, lamps);
    lamps.push(group.lamp);
    group.since = before.get(group.key)?.since ?? game.tick;
    group.kept = group.things.some((thing) => thing.kept);
  }
}

export function sink(game, group, by = "player") {
  const ids = new Set(group.things.map((thing) => thing.id));
  const parts = group.things.length;
  const paths = links(game.works).filter(({ from }) => ids.has(from.id)).map(({ from, to, flies }) => [from.id, to.id, flies]);
  const rate = measure(group.things, game.works.multiplier);
  game.works.things = game.works.things.filter((thing) => !ids.has(thing.id));
  game.works.goods = game.works.goods.filter((good) => !ids.has(good.to));
  game.sunk.push({
    parts,
    rate,
    x: group.x,
    y: group.y,
    t: 0,
    links: paths,
    things: group.things.map(({ id, kind, x, y, tape, aim }) => ({ id, kind, x: x - group.x, y: y - group.y, ...(tape && { tape }), ...(aim && { aim }) })),
  });
  if (group.things.every((thing) => thing.set)) {
    const seen = {};
    const before = { sunk: game.sunk.slice(0, -1) };
    const again = group.things.reduce((sum, { kind }) => sum + priceFor(before, kind, (seen[kind] = (seen[kind] ?? -1) + 1)), 0);
    game.sunk.at(-1).step = Math.max(1, Math.min(RULES.priceStep(game.sunk.length), (sunkRate(game) * RULES.pace) / again));
  }
  // Older works keep their shape but not their recordings, which keeps the save small.
  for (const old of game.sunk.slice(0, -6)) for (const thing of old.things) delete thing.tape;
  game.works.multiplier = multiplierOf(game);
  // Its sales are counted from the bottom now.
  game.sales = [];
  game.surfaceRate = 0;
  regroup(game);
  game.events.push({ type: "sank", x: group.x, y: group.y, parts, rate, multiplier: game.works.multiplier, by });
}

// ---- Pointers ---------------------------------------------------------------

function thingAt(game, x, y, byThumb = false) {
  let best = null;
  let nearest = Infinity;
  for (const thing of game.works.things) {
    const handle = handleOf(thing);
    const gap = distance(x, y, handle.x, handle.y);
    if (gap <= handle.r + 4 && gap / handle.r < nearest) [best, nearest] = [{ thing, part: "handle" }, gap / handle.r];
    // A blank hand's glove has a brass ring around it, so it answers too, even beside somebody's handle.
    // While it's being shown something, the handles are what matters.
    const reach = distance(x, y, thing.x - 20, thing.y) / 17;
    if (thing.kind === "hand" && !thing.tape && game.lesson?.hand !== thing.id && reach <= 1 && reach < nearest) [best, nearest] = [{ thing, part: "body" }, reach];
  }
  if (best) return best;
  // Square tins can be picked up by their corners.
  const onBody = (thing) => {
    const { radius, half } = THINGS[thing.kind];
    return distance(x, y, thing.x, thing.y) <= radius || (half && Math.abs(x - thing.x) <= half[0] && Math.abs(y - thing.y) <= half[1]);
  };
  let body = game.works.things.findLast(onBody);
  if (!body && byThumb) {
    const outside = (thing) => distance(x, y, thing.x, thing.y) - Math.max(THINGS[thing.kind].radius + NEAR, THUMB);
    body = game.works.things.filter((thing) => outside(thing) <= 0).sort((a, b) => outside(a) - outside(b))[0];
  }
  return body ? { thing: body, part: "body" } : null;
}

const startDrag = (pointer, thing) => void Object.assign(pointer, { job: "drag", thing: thing.id, offX: thing.x - pointer.x, offY: thing.y - pointer.y, startX: pointer.x, startY: pointer.y, fromX: thing.x, fromY: thing.y, moved: false, pupil: false, lifted: false, far: 0, held: 0 });

// Every gesture but one moves or is quick, so a finger that holds still wants the whole
// thing. Holding is the Photocopier's own job, so there it slides off the lid instead.
function tryLift(game, pointer, thing) {
  if (pointer.by !== "touch" || pointer.lifted || game.lesson) return;
  const gone = distance(pointer.x, pointer.y, pointer.startX, pointer.startY);
  pointer.far = Math.max(pointer.far, gone);
  pointer.held++;
  const type = pointer.job === "work" ? handleOf(thing).type : null;
  const still = type !== "hold" && pointer.far < STILL;
  const slid = (type === "press" || (type === "hold" && !thing.flashes)) && gone > SLIDE;
  thing.lifting = still ? clamp((pointer.held - 8) / (HOLD - 8), 0, 1) : 0;
  if (!slid && !(still && pointer.held >= HOLD)) return;
  if (type) {
    // Nothing half done comes of it.
    Object.assign(thing, calm());
    letGo(game.works, thing, "player");
  }
  startDrag(pointer, thing);
  pointer.lifted = thing.dragged = true;
  thing.glide = null;
  thing.lifting = 1;
  game.events.push({ type: "picked", id: thing.id, x: thing.x, y: thing.y, held: still });
}

function press(game, pointer) {
  const { x, y } = pointer;
  const { rod } = game.fishing;
  setDown(game);
  if (game.lesson) return pressInLesson(game, pointer);
  if (rod.state === "fight" && !handOnRod(game)) return Object.assign(pointer, { job: "rod" }), pressRod(game, x, y);
  const lamp = readyGroups(game).find((group) => distance(x, y, group.lamp.x, group.lamp.y) < 29);
  if (lamp) {
    Object.assign(pointer, { job: "lamp", group: lamp.key });
    // A hand that was already pushing makes way.
    game.push = null;
    game.events.push({ type: "pushing", ...lamp.lamp });
    return;
  }
  // While a fish is at the float, water beside a thing is still water.
  const caller = game.fishing.fish.find((fish) => fish.id === rod.fish);
  const calm = rod.state === "idle" || (rod.state === "wait" && !["nibble", "startled"].includes(caller?.mode));
  const hit = thingAt(game, x, y, pointer.by === "touch" && calm);
  if (hit?.part === "handle") {
    const holder = hit.thing.holder;
    // The player's hand always wins.
    if (holder !== null && holder !== "player") letGo(game.works, hit.thing, holder);
    if (hit.thing.holder === null && grab(game.works, hit.thing, "player", x, y)) {
      Object.assign(pointer, { job: "work", thing: hit.thing.id, startX: x, startY: y, far: 0, held: 0, lifted: false });
      return;
    }
  }
  if (hit) {
    return startDrag(pointer, hit.thing);
  }
  if (distance(x, y, CAT.x, CAT.y) < 24) return (pointer.job = "none"), void game.events.push({ type: "cat", ...CAT });
  // A thumb resting on the jetty or the bank doesn't move the cast.
  if ((y > 596 || y < 70) && (rod.state === "idle" || rod.state === "wait")) return void (pointer.job = "none");
  pointer.job = "rod";
  takeRod(game);
  pressRod(game, x, y);
}

function pressInLesson(game, pointer) {
  const { lesson, works } = game;
  const hand = find(works, lesson.hand);
  pointer.job = "none";
  const lamp = !lesson.open && !lesson.rod && readyGroups(game).find((group) => distance(pointer.x, pointer.y, group.lamp.x, group.lamp.y) < 29);
  if (lamp) {
    if (distance(hand.x, hand.y, lamp.lamp.x, lamp.lamp.y) > RULES.lampReach) return void game.events.push({ type: "toofar", ...lamp.lamp });
    lesson.started = true;
    lesson.open = { target: "lamp", start: lesson.t, points: [], at: [lamp.lamp.x - hand.x, lamp.lamp.y - hand.y] };
    lesson.touches.push(lesson.open);
    game.push = null;
    Object.assign(pointer, { job: "lamp", group: lamp.key });
    return void game.events.push({ type: "pushing", ...lamp.lamp });
  }
  const hit = thingAt(game, pointer.x, pointer.y);
  // Once it's the rod being shown, every press that isn't on the hand is part of it.
  const atRod = !lesson.started && hit?.part !== "handle" && hit?.thing !== hand && distance(pointer.x, pointer.y, ROD.x, ROD.y) < ROD.r;
  if (atRod && !rodInReach(hand)) return void game.events.push({ type: "toofar", x: ROD.x, y: ROD.y - 20 });
  const onRod = lesson.rod ? hit?.thing !== hand || game.fishing.rod.state === "fight" : atRod;
  if (onRod && !lesson.open) {
    takeRod(game);
    lesson.started = lesson.rod = true;
    lesson.open = { target: "rod", start: lesson.t, points: [] };
    lesson.touches.push(lesson.open);
    pointer.job = "rod";
    return pressRod(game, pointer.x, pointer.y);
  }
  if (hit?.thing === hand) {
    if (hit.part === "handle") game.events.push({ type: "ownkey", x: hand.x, y: hand.y });
    // Until it's been shown something it can still be dragged closer. A tap calls the lesson off.
    else if (!lesson.started) (startDrag(pointer, hand), (pointer.pupil = true));
    else endLesson(game);
    return;
  }
  // Tapping another glove moves straight on to teaching that one.
  if (hit?.part === "body" && hit.thing.kind === "hand" && !lesson.open) {
    endLesson(game);
    return startLesson(game, hit.thing.id);
  }
  if (hit?.part === "handle" && !inReach(hand, hit.thing)) return void game.events.push({ type: "toofar", x: hit.thing.x, y: hit.thing.y });
  if (hit?.part === "handle" && !lesson.open) {
    const thing = hit.thing;
    if (thing.holder !== null && thing.holder !== "player") letGo(works, thing, thing.holder);
    if (!grab(works, thing, "player", pointer.x, pointer.y)) return;
    lesson.started = true;
    lesson.open = { target: thing.id, start: lesson.t, points: [], turned: 0 };
    lesson.touches.push(lesson.open);
    lesson.open.worked = thing.fired === works.tick;
    Object.assign(pointer, { job: "work", thing: thing.id });
  } else if (lesson.started ? !hit && !lesson.open : distance(pointer.x, pointer.y, hand.x, hand.y) > RULES.reach) endLesson(game);
}

function tickPointer(game, pointer) {
  const { works, lesson } = game;
  if (pointer.job === "rod") {
    aimRod(game, pointer.x, pointer.y);
    game.fishing.rod.touched = game.tick;
    if (lesson?.open?.target === "rod") lesson.open.points.push([pointer.x, pointer.y]);
  } else if (pointer.job === "work") {
    const thing = find(works, pointer.thing);
    if (!thing || thing.holder !== "player") return void (pointer.job = "none");
    tryLift(game, pointer, thing);
    if (pointer.job !== "work") return;
    const turned = move(works, thing, "player", pointer.x, pointer.y);
    if (lesson?.open?.target === thing.id) {
      const handle = handleOf(thing);
      lesson.open.points.push([pointer.x - handle.x, pointer.y - handle.y]);
      lesson.open.turned += turned;
      // Some jobs are done mid-gesture, such as each stroke of a brush.
      lesson.open.worked ||= thing.fired === works.tick;
    }
  } else if (pointer.job === "lamp") {
    const group = readyGroups(game).find((one) => one.key === pointer.group);
    // Sliding off the lamp calls it off, like any button.
    const shown = lesson?.open?.target === "lamp" ? lesson.open : null;
    if (!group || distance(pointer.x, pointer.y, group.lamp.x, group.lamp.y) > 52) {
      if (shown) Object.assign(lesson, { open: null, idle: 0 });
      return void (pointer.job = "none");
    }
    shown?.points.push([pointer.x - group.lamp.x, pointer.y - group.lamp.y]);
    game.push = { key: group.key, t: (game.push?.t || 0) + 1, at: game.tick };
    if (game.push.t < PUSH) return;
    pointer.job = "none";
    game.push = null;
    if (shown) ((shown.worked = true), Object.assign(lesson, { open: null, idle: 0 }));
    sink(game, group);
  } else if (pointer.job === "drag") {
    const thing = find(works, pointer.thing);
    if (!thing) return void (pointer.job = "none");
    const gone = distance(pointer.x, pointer.y, pointer.startX, pointer.startY);
    if (!pointer.moved) tryLift(game, pointer, thing);
    if (!pointer.moved && gone < 7) return;
    pointer.moved = true;
    thing.lifting = pointer.by === "touch" ? 1 : 0;
    // It rises out from under the finger the further it's carried, so a small nudge stays small.
    pointer.far = Math.max(pointer.far, gone);
    const raise = pointer.by === "touch" ? clamp(pointer.offY + RAISE, 0, RAISE) * Math.min(1, pointer.far / 70) : 0;
    thing.dragged = true;
    thing.glide = null;
    thing.x = clamp(pointer.x + pointer.offX, POND.left, POND.right);
    // It can be carried off the water, but only as far as the tackle box.
    pointer.box = overBox(pointer.x, pointer.y);
    thing.y = clamp(pointer.y + pointer.offY - raise, POND.top, pointer.y > 560 ? 690 : POND.bottom);
    thing.boxed = pointer.box;
  }
}

function release(game, pointer) {
  const { works, lesson } = game;
  if (pointer.job === "rod") {
    releaseRod(game);
    if (lesson?.open?.target === "rod") lesson.open = null;
  }
  if (pointer.job === "lamp") {
    if (lesson?.open?.target === "lamp") Object.assign(lesson, { open: null, idle: 0 });
    else {
      // Where a hand would see to it, a tap says to leave this one up, and another tap takes that back.
      const group = readyGroups(game).find((one) => one.key === pointer.group);
      if (group && !pointer.cancelled && (group.kept || lampHand(game, group))) {
        group.kept = !group.kept;
        for (const thing of group.things) thing.kept = group.kept;
        game.events.push({ type: group.kept ? "kept" : "unkept", ...group.lamp });
      }
    }
    return;
  }
  const thing = pointer.thing && find(works, pointer.thing);
  if (thing) thing.lifting = 0;
  if (pointer.job === "work" && thing) {
    // A gesture the phone interrupted isn't a finished one.
    if (pointer.cancelled) Object.assign(thing, calm());
    thing.fired = -1;
    letGo(works, thing, "player");
    if (lesson?.open?.target === thing.id) {
      lesson.open.worked ||= thing.fired > 0;
      lesson.open = null;
      lesson.idle = 0;
    }
  }
  if (pointer.job === "drag" && thing) {
    thing.dragged = false;
    thing.boxed = false;
    if (pointer.moved && pointer.box && !pointer.cancelled) {
      if (lesson?.hand === thing.id) endLesson(game);
      if (putBack(game, thing.id)) return;
    }
    if (pointer.moved) putDown(works, thing, { x: pointer.fromX, y: pointer.fromY });
    if (!pointer.moved) {
      // Held and let go again: it was only being looked at.
      if (pointer.lifted) return;
      if (pointer.pupil) return void (lesson?.hand === thing.id && endLesson(game));
      if (thing.kind === "hand") startLesson(game, thing.id);
      else game.events.push({ type: "knock", x: thing.x, y: thing.y });
    }
  }
}

// ---- One tick ---------------------------------------------------------------

export function tickGame(game, pointers = []) {
  game.tick++;
  game.events.length = 0;
  game.events.push(...game.queued.splice(0));
  for (const next of pointers) {
    const now = (game.pointers[next.id] ||= { down: false });
    const was = now.down;
    now.x = next.x;
    now.y = next.y;
    now.down = next.down;
    now.cancelled = next.cancelled;
    now.by = next.by;
    if (next.down && !was) press(game, now);
    if (now.down) tickPointer(game, now);
    else if (was) {
      tickPointer(game, now);
      release(game, now);
      delete game.pointers[next.id];
    } else delete game.pointers[next.id];
  }
  if (game.carry && game.tick - game.carry.t > SET_DOWN) setDown(game);
  const { lesson } = game;
  if (lesson?.rod) {
    // Waiting for the fish is part of what it's shown.
    lesson.t++;
    if (lesson.t >= RULES.rodTape || (game.fishing.rod.state === "idle" && !lesson.open)) endLesson(game);
  } else if (lesson?.started) {
    // The tape waits while the player works out what to show next.
    if (lesson.open || lesson.idle < IDLE_KEPT) lesson.t++;
    if (!lesson.open) lesson.idle++;
    if (lesson.t >= RULES.tape || (!lesson.open && lesson.idle > IDLE_END)) endLesson(game);
  }
  tickRodHand(game);
  const { total } = game.fishing;
  tickFishing(game);
  if (game.fishing.total > total) for (const event of game.events) if (event.type === "caught") event.byHand = handOnRod(game);
  tickWorks(game.works);
  tickOrders(game);
  tickLampHands(game);
  // Let go early and it bobs back up.
  if (game.push && game.push.at !== game.tick) {
    game.push.t -= 4;
    if (game.push.t <= 0) game.push = null;
  }
  for (const thing of game.works.things) if (thing.arrive > 0) thing.arrive--;
  const { sold } = game.works;
  game.works.sold = 0;
  game.money += sold;
  game.earned.hands += sold;
  if (game.tick % 60 === 0) {
    game.sales.unshift(0);
    game.sales.length = Math.min(game.sales.length, 11);
    const full = game.sales.slice(1);
    game.surfaceRate = full.length ? full.reduce((sum, one) => sum + one, 0) / full.length : 0;
  }
  game.sales[0] = (game.sales[0] || 0) + sold;
  const below = sunkRate(game) / 60;
  game.money = Math.min(RULES.most * 1e50, game.money + below);
  game.earned.sunk += below;
  for (const works of game.sunk) works.t++;
  if (game.tick % 10 === 0) {
    const before = readyGroups(game).length;
    regroup(game);
    if (readyGroups(game).length > before) game.events.push({ type: "ready", ...readyGroups(game).at(-1).lamp });
  }
  game.events.push(...game.works.events);
  game.works.events.length = 0;
}

// Keyboard players move things a step at a time. Like a finger, the keys lift a thing
// over whatever is in the way and put it down after a moment's rest.
const SET_DOWN = 24;
function setDown(game) {
  const { carry } = game;
  if (!carry) return;
  game.carry = null;
  const thing = find(game.works, carry.id);
  if (!thing) return;
  thing.dragged = false;
  putDown(game.works, thing, carry);
}
export function nudge(game, id, dx, dy) {
  const thing = find(game.works, id);
  if (!thing) return;
  if (game.carry?.id !== id) {
    if (thing.dragged) return; // a finger has it
    setDown(game);
    game.carry = { id, x: thing.x, y: thing.y };
  }
  game.carry.t = game.tick;
  thing.dragged = true;
  thing.glide = null;
  thing.x = clamp(thing.x + dx, POND.left, POND.right);
  thing.y = clamp(thing.y + dy, POND.top, POND.bottom);
}
