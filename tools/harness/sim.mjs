// Bots that play through the same pointers a person uses, without drawing.
//   angler: only fishes.   holder: only fishes, and never lets go of the line.
//     steady: builds five-part works.   small: three parts.
//   big: seven parts.   five: five parts, with the best there is to buy.
//   heap: fills more of the pond each time, with everything in the tackle box.   idle: buys a mill and then only fishes.
//   crew: starts at the heap checkpoint, sets two hands to buying, teaching and sinking, then lets go for good.
//   ditto: from a new game, sinks two works, sets hands to copying a third and sinking, then lets go for good.
import { coverage, createGame, buy, priceFor, readyGroups, sunkRate, tickGame } from "../../src/sim/game.js";
import { RULES } from "../../src/data/things.js";
import { handleOf, isTended, keptShare } from "../../src/sim/works.js";
import { random } from "../../src/sim/rng.js";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pack } from "../../src/save.js";
import { checkpoint } from "../../src/sim/checkpoints.js";
import { ROWS } from "../compose.mjs";

// Found by tools/compose.mjs. Turned into a shopping list and a lesson for each hand.
const ORDER = ["mill", "stamp", "hand", "horn", "laundry", "exporter", "copier"];
function planFrom({ machines }) {
  const busy = new Set(machines.map((one) => Math.floor(one.hand / 2)));
  const hands = [...busy].flatMap((row) => [row * 2, row * 2 + 1]);
  const all = [...machines.map((one, i) => ({ ...one, m: i, x: one.slot % 2 ? 340 : 60, y: ROWS[Math.floor(one.slot / 2)] })), ...hands.map((h) => ({ kind: "hand", h, x: h % 2 ? 249 : 151, y: ROWS[Math.floor(h / 2)] }))];
  all.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const placeOf = (m) => all.findIndex((one) => one.m === m);
  const lessons = {};
  all.forEach((one, i) => {
    if (one.kind !== "hand") return;
    const jobs = all.flatMap((other, j) => (other.hand === one.h ? [[j, other.kind === "exporter" ? { to: placeOf(other.throwTo) } : other.count]] : []));
    lessons[i] = [...jobs, [all.findIndex((other) => other.h === (one.h ^ 1)), "enough"]];
  });
  return { parts: all.map((one) => [one.kind, one.x, one.y]), lessons, first: {} };
}
// The best two rows can do. Low enough that a second one fits above it.
const LOW = planFrom({ machines: [{ kind: "stamp", slot: 0, count: 1, hand: 0 }, { kind: "mill", slot: 1, count: 4, hand: 1 }, { kind: "laundry", slot: 2, count: 5, hand: 2 }, { kind: "exporter", slot: 3, count: 1, hand: 3, throwTo: 0 }] });
const FOUND = JSON.parse(readFileSync(new URL("./plans.json", import.meta.url), "utf8")).map(planFrom);

// A plan is a layout, in the order to buy it, and a lesson for each hand.
// Lessons are [thing, turns]; turns only matter for cranks and keys.
const PLANS = {
  small: {
    parts: [["mill", 130, 250], ["hand", 190, 320], ["hand", 110, 350]],
    lessons: { 1: [[0, 4], [2, 1.6]], 2: [[1, 2]] },
    first: { 1: [[0, 6]] },
  },
  steady: {
    parts: [["mill", 120, 240], ["stamp", 215, 215], ["hand", 165, 312], ["hand", 246, 322], ["horn", 300, 250]],
    lessons: { 2: [[0, 4], [3, 1.7]], 3: [[1, 1], [4, 1], [2, 1.8]] },
    first: { 2: [[0, 5], [1, 1]] },
  },
  big: {
    parts: [["mill", 70, 240], ["stamp", 190, 240], ["hand", 125, 320], ["hand", 240, 315], ["horn", 300, 235], ["mill", 245, 392], ["hand", 165, 395]],
    lessons: { 2: [[0, 4], [6, 1.7]], 6: [[5, 4], [3, 1.7]], 3: [[1, 1], [4, 1], [2, 1.8]] },
    first: { 2: [[0, 5]] },
  },
};
PLANS.five = [PLANS.steady, {
  parts: [["mill", 120, 240], ["stamp", 215, 215], ["hand", 165, 312], ["hand", 246, 322], ["laundry", 300, 250]],
  lessons: { 2: [[0, 3], [3, "enough"]], 3: [[1, 1], [4, 6], [2, "enough"]] },
  first: { 2: [[0, 5], [1, 1]] },
}];
PLANS.heap = [PLANS.steady, PLANS.big, ...FOUND];
const MINUTES = { crew: 90, ditto: 45, five: 60, heap: 60, angler: 20, holder: 20, idle: 20, steady: 60, small: 60, big: 60 };

function* rest(ticks) {
  for (let i = 0; i < ticks; i++) yield null;
}
function* tap(x, y) {
  for (let i = 0; i < 4; i++) yield { x, y };
  yield* rest(6);
}
// Works one handle the way a thumb would: a little slow, a little uneven.
function* work(game, thing, turns = 1, mine = []) {
  const handle = handleOf(thing);
  const wobble = () => (random(bot) - 0.5) * 2;
  if (handle.type === "press") for (let i = 0; i < 6; i++) yield { x: handle.x, y: handle.y };
  else if (handle.type === "hold") for (let i = 0; i < turns * RULES.sweep + 3; i++) yield { x: handle.x + wobble(), y: handle.y + wobble() };
  else if (handle.type === "scrub" && thing.kind === "school") for (let i = 0; i < turns * 13 + 9; i++) yield { x: handle.x + Math.sin((i / 26) * 6.283) * 15, y: handle.y + wobble() };
  else if (handle.type === "scrub") for (let i = 0; i < turns * 9 + 7; i++) yield { x: handle.x + wobble(), y: handle.y + Math.sin((i / 18) * 6.283) * 15 };
  else if (handle.type === "carry") for (let i = 0; i < 26; i++) yield { x: handle.x + (Math.min(1, i / 20) * (turns.x - handle.x)), y: handle.y + Math.min(1, i / 20) * (turns.y - handle.y) };
  else if (handle.type === "flick") {
    const to = mine[turns.to] || { x: 200, y: 330 };
    for (let i = 0; i < 9; i++) yield { x: handle.x + (Math.max(0, i - 3) * (to.x - thing.x)) / 24, y: handle.y + (Math.max(0, i - 3) * (to.y - thing.y)) / 24 };
  } else if (handle.type === "pull") for (let i = 0; i < 22; i++) yield { x: handle.x + wobble(), y: handle.y + Math.min(57, i * 3.2) };
  else {
    const r = handle.type === "key" ? 12 : 20;
    for (let i = 0; i <= turns * 34; i++) yield { x: handle.x + Math.cos((i / 34) * 6.283) * r + wobble(), y: handle.y + Math.sin((i / 34) * 6.283) * r + wobble() };
  }
  yield* rest(9);
}
const bot = { seed: 1, run: 1 };

function* fishOnce(game, stubborn) {
  const { fishing } = game;
  const { rod } = fishing;
  const open = fishing.fish.filter((fish) => fish.mode === "roam" && fish.y > 110 && fish.y < 500 && fish.x > 30 && fish.x < 370);
  const goal = open.sort((a, b) => a.y - b.y).at(-1) || { x: 200, y: 300, angle: 0 };
  yield* rest(25);
  for (let i = 0; i < 9; i++) yield { x: goal.x + Math.cos(goal.angle) * 34, y: goal.y + Math.sin(goal.angle) * 34 };
  let seen = 0;
  let hold = true;
  for (let waited = 0; waited < 3600; waited++) {
    if (rod.state === "idle" && waited > 40) return;
    if (rod.state === "bite") {
      // About a quarter of a second to react.
      if (++seen > 15) yield { x: 200, y: 400 };
      else yield null;
    } else if (rod.state === "fight") {
      if (game.tick % 9 === 0) hold = stubborn || hold ? stubborn || rod.tension < 0.86 : rod.tension < 0.5;
      yield hold ? { x: 200, y: 400 } : null;
    } else yield null;
  }
}

function* builder(game, plans, rounds = Infinity, { keep = false } = {}) {
  for (let round = 0; round < rounds; round++) {
    const plan = Array.isArray(plans) ? plans[Math.min(round, plans.length - 1)] : plans;
    const mine = [];
    const taught = new Set();
    for (const [kind, x, y] of plan.parts) {
      while (game.money < priceFor(game, kind)) yield* earn(game, mine);
      yield* rest(70);
      const thing = buy(game, kind);
      if (!thing) throw new Error(`Bot has no room for a ${kind} in works ${round + 1}. Afloat: ${game.works.things.map((one) => one.kind)}`);
      mine.push(thing);
      yield* rest(50);
      // Drag it into place by a spot that isn't its handle.
      const grip = { mill: [-30, 0], stamp: [0, 30], horn: [-25, -15], hand: [-20, 0], laundry: [-33, 12], exporter: [-30, -22], copier: [-28, 24], box: [-30, -24], school: [-31, 20], ditto: [-31, 24] }[kind];
      const from = { x: thing.x + grip[0], y: thing.y + grip[1] };
      for (let i = 0; i <= 24; i++) yield { x: from.x + ((x + grip[0] - from.x) * i) / 24, y: from.y + ((y + grip[1] - from.y) * i) / 24 };
      yield* rest(10);
      // A lesson can be given as soon as everything in it is on the water.
      for (const [index, lesson] of Object.entries(Object.keys(plan.first).length ? plan.first : plan.lessons)) {
        if (taught.has(index) || lesson.some(([target]) => !mine[target]) || !mine[index]) continue;
        taught.add(index);
        yield* teach(game, mine, index, lesson);
      }
    }
    for (const [index, lesson] of Object.entries(plan.lessons)) if (Object.keys(plan.first).length || !taught.has(index)) yield* teach(game, mine, index, lesson);
    for (let tries = 0; !readyGroups(game).length; tries++) {
      yield* rest(60);
      if (tries > 5) throw new Error(`Bot is stuck: works ${round + 1} never became ready: ${JSON.stringify(mine.map((t) => [t.kind, Math.round(t.x), Math.round(t.y), isTended(game.works, t), t.kind === "hand" ? [keptShare(game.works, t), t.tape?.touches.map((x) => x.target), t.tape?.length] : 0]))}`);
    }
    if (keep && round === rounds - 1) return mine;
    const [group] = readyGroups(game);
    // Savor it before letting go.
    yield* rest(180);
    for (let i = 0; i < 70 && readyGroups(game).length; i++) yield group.lamp;
    yield* rest(120);
  }
}
// Buys something and drags it into place.
function* fetch(game, kind, x, y) {
  while (game.money < priceFor(game, kind)) yield* rest(60);
  const thing = buy(game, kind);
  yield* rest(50);
  const grip = { box: [-30, -24], school: [-31, 20], ditto: [-31, 24], hand: [-20, 0] }[kind];
  for (let i = 0; i <= 24; i++) yield { x: thing.x + ((x + grip[0] - thing.x) * i) / 24 + (grip[0] * (24 - i)) / 24, y: thing.y + ((y + grip[1] - thing.y) * i) / 24 + (grip[1] * (24 - i)) / 24 };
  yield* rest(40);
  return thing;
}
// Shows a hand a lamp, which sinks what's under it, and then the key that keeps its helper going.
function* showLamp(game, hand, helper) {
  yield* tap(hand.x - 21, hand.y);
  yield* rest(20);
  const near = readyGroups(game).map((group) => group.lamp).sort((a, b) => Math.hypot(a.x - hand.x, a.y - hand.y) - Math.hypot(b.x - hand.x, b.y - hand.y))[0];
  if (!near || Math.hypot(near.x - hand.x, near.y - hand.y) > RULES.lampReach) throw new Error(`Bot's lamp hand at ${Math.round(hand.x)},${Math.round(hand.y)} can't reach a lamp: ${JSON.stringify(near)}`);
  for (let i = 0; i < 58; i++) yield near;
  yield* rest(9);
  yield* work(game, helper, 2);
  while (game.lesson) yield null;
}
// Where the crew's hand for the lamps sits and where the drawer is pulled to. Each seed sets up differently.
const CREWS = [[200, 420, 200, 318], [200, 420, 200, 250], [200, 420, 150, 318], [210, 410, 200, 318], [190, 400, 200, 318], [200, 420, 200, 360]];
function* crew(game, seed) {
  const [keepX, keepY, spotX, spotY] = CREWS[(seed - 1) % CREWS.length];
  const [first] = readyGroups(game);
  for (let i = 0; i < 70; i++) yield first.lamp;
  yield* rest(120);
  // The works the tackle box will go on making.
  yield* builder(game, LOW, 1);
  const school = yield* fetch(game, "school", 58, 516);
  const box = yield* fetch(game, "box", 193, 516);
  const buyer = yield* fetch(game, "hand", 125, 455);
  const keeper = yield* fetch(game, "hand", keepX, keepY);
  const spot = { x: spotX, y: spotY };
  do {
    yield* work(game, box, spot);
    yield* rest(30);
  } while (box.lap || box.note);
  while (!readyGroups(game).length) yield* work(game, school, 2);
  const mine = [box, school, buyer, keeper];
  yield* teach(game, mine, 2, [[0, spot], [1, 3], [3, 2]]);
  yield* showLamp(game, keeper, buyer);
}
function* copycat(game) {
  yield* builder(game, PLANS.five, 2);
  const [mill] = yield* builder(game, PLANS.five[1], 1, { keep: true });
  const ditto = yield* fetch(game, "ditto", 60, 490);
  const copyist = yield* fetch(game, "hand", 138, 505);
  const keeper = yield* fetch(game, "hand", 205, 430);
  yield* teach(game, [ditto, copyist, keeper], 1, [[0, { x: mill.x - 20, y: mill.y }], [2, 2]]);
  yield* showLamp(game, keeper, copyist);
}
function* teach(game, mine, index, lesson) {
  const hand = mine[index];
  yield* tap(hand.x - 21, hand.y);
  yield* rest(20);
  for (const [target, turns] of lesson) {
    // Wind the other hand for as long as this tape will turn out to be.
    const enough = () => ((game.lesson?.t || 0) + 62) / 60 / 2.6;
    yield* work(game, mine[target], turns === "enough" ? Math.max(0.7, enough()) : turns, mine);
  }
  while (game.lesson) yield null;
  yield* rest(20);
}
// Whatever pays: fish until there's a mill, then do the rounds.
function* earn(game, mine) {
  const has = (kind) => mine.find((thing) => thing.kind === kind);
  const mill = has("mill");
  if (!mill) {
    if (!sunkRate(game)) return yield* fishOnce(game);
    return yield* rest(60);
  }
  for (const hand of mine.filter((thing) => thing.kind === "hand" && thing.tape && thing.spring < 9)) yield* work(game, hand, 4);
  if (!mine.some((thing) => thing.tape?.turns[mill.id])) yield* work(game, mill, 5);
  else yield* rest(30);
  if (has("laundry")?.tray.length > 2 && !has("laundry").owner) yield* work(game, has("laundry"), has("laundry").tray.length);
  for (const kind of ["stamp", "horn"]) if (has(kind)?.tray.length >= (kind === "horn" ? 7 : 4)) yield* work(game, has(kind));
}
function* script(name, game) {
  if (name === "angler") for (;;) yield* fishOnce(game);
  if (name === "holder") for (;;) yield* fishOnce(game, true);
  if (name === "idle") {
    while (game.money < priceFor(game, "mill")) yield* fishOnce(game);
    buy(game, "mill");
    for (;;) yield* fishOnce(game);
  }
  if (name === "crew" || name === "ditto") {
    yield* name === "crew" ? crew(game, bot.run) : copycat(game);
    // From here on, nobody touches anything.
    bot.off = true;
    for (;;) yield null;
  }
  yield* builder(game, PLANS[name]);
}

function playOne(name, seed, minutes) {
  const game = name === "crew" ? checkpoint("heap", seed) : createGame(seed);
  const off = { at: null, sank: [], bought: 0, taught: 0, copied: 0, peak: 0, overHalf: 0 };
  bot.off = false;
  game.tips = { milled: 1, stamped: 1, tooted: 1, learned: 1, wound: 1, washed: 1, flung: 1, copied: 1 };
  bot.seed = seed * 7919;
  bot.run = seed;
  const moves = script(name, game);
  const firsts = {};
  const sinks = [];
  const works = [];
  let busiest = 0;
  let crowd = null;
  const perMinute = [];
  let longest = 0;
  let since = 0;
  let last = null;
  for (let tick = 0; tick < minutes * 3600; tick++) {
    const at = moves.next().value;
    const pointers = at ? [{ id: 1, ...at, down: true }] : last ? [{ id: 1, ...last, down: false }] : [];
    last = at || null;
    if (bot.off && off.at !== null && pointers.length) throw new Error("The bot touched something after letting go");
    tickGame(game, pointers);
    if (bot.off) {
      off.at ??= Math.round(tick / 36) / 100;
      for (const { type, by, who, parts } of game.events) {
        if (type === "sank") off.sank.push({ at: Math.round(tick / 36) / 100, parts, by: `hand ${by}` });
        if (type === "bought") off.bought++;
        if (type === "schooled" && who !== "player") off.taught++;
        if (type === "dittoed") off.copied++;
      }
      if (tick % 60 === 0) {
        const now = coverage(game);
        off.peak = Math.max(off.peak, Math.round(now * 100) / 100);
        if (now >= 0.5) off.overHalf += 1;
      }
    }
    const now = Math.round(tick / 36) / 100;
    for (const event of game.events) {
      if (event.type === "bought" && !firsts[event.kind]) firsts[event.kind] = now;
      if (event.type === "caught" && !firsts.fish) firsts.fish = now;
      if (event.type === "sank") (sinks.push(now), works.push({ at: now, parts: event.parts, rate: event.rate, earned: game.earned.hands + game.earned.sunk }));
      if (["bought", "sank", "caught"].includes(event.type)) ((longest = Math.max(longest, tick - since)), (since = tick));
    }
    if (tick % 300 === 0 && (name !== "crew" || bot.off) && coverage(game) > busiest) {
      busiest = coverage(game);
      crowd = pack(game);
    }
    if (tick % 3600 === 3599) perMinute.push(game.earned.fishing + game.earned.hands + game.earned.sunk);
    if (!Number.isFinite(game.money)) throw new Error("Money stopped being a number");
  }
  const { fishing } = game;
  // "play goto busiest" opens the fullest this pond ever was, and "play goto last" how it ended.
  const dir = new URL("../../playtest/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  if (crowd) writeFileSync(new URL("busiest.json", dir), crowd);
  writeFileSync(new URL("last.json", dir), pack(game));
  return {
    seed,
    minutesTo: firsts,
    sinks: sinks.slice(0, 8),
    sinkCount: sinks.length,
    works: works.slice(0, 8),
    busiest: Math.round(busiest * 100) / 100,
    ...(off.at !== null && { handsOff: off }),
    multiplier: game.works.multiplier,
    earned: game.earned.fishing + game.earned.hands + game.earned.sunk,
    fishingPerMinute: Math.round((game.earned.fishing / minutes) * 100) / 100,
    caught: fishing.total,
    lost: fishing.lost,
    species: Object.fromEntries(Object.entries(fishing.caught).map(([kind, { count }]) => [kind, count])),
    longestLullMinutes: Math.round(longest / 36) / 100,
  };
}

export async function simulate({ bot: name, runs, seed, minutes = MINUTES[name] }) {
  if (!MINUTES[name]) throw new Error(`Unknown bot "${name}". Known: ${Object.keys(MINUTES).join(", ")}`);
  const results = [];
  for (let i = 0; i < runs; i++) results.push(playOne(name, seed + i, minutes));
  const median = (pick) => results.map(pick).filter((n) => n !== undefined).sort((a, b) => a - b)[Math.floor(results.length / 2)];
  return {
    bot: name,
    minutesPlayed: minutes,
    runs,
    median: {
      firstMill: median((run) => run.minutesTo.mill),
      firstHand: median((run) => run.minutesTo.hand),
      firstSink: median((run) => run.sinks[0]),
      sinks: median((run) => run.sinkCount),
      fifthSink: median((run) => run.sinks[4]),
      earnedAtFifth: median((run) => run.works[4]?.earned),
      rateOfFifth: median((run) => run.works[4]?.rate),
      earned: median((run) => run.earned),
      fishingPerMinute: median((run) => run.fishingPerMinute),
    },
    results,
  };
}
