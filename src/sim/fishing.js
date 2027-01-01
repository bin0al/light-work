// The pond, the rod and the fish. Nothing bought or sunk ever changes how this plays.
import { FISH, midSize } from "../data/fish.js";
import { THINGS } from "../data/things.js";
import { between, clamp, distance, random, turnTo } from "./rng.js";

export const WATER = { left: 24, right: 376, top: 96, bottom: 552 };
export const HOME = { x: 200, y: 578 }; // the end of the jetty, where fish are landed
const COUNT = 7;
const LANDING = 34;

export function createFishing() {
  return { fish: [], nextFish: 1, rod: { state: "idle", x: 200, y: 560, t: 0, tension: 0, strain: 0, lean: 0, fish: null }, caught: {}, total: 0, lost: 0 };
}

// ---- Fish -------------------------------------------------------------------

function spawn(game, anywhere) {
  const { fishing } = game;
  const open = Object.entries(FISH).filter(([, kind]) => (fishing.total >= 2 || kind.easy) && (kind.needs !== "mill" || game.bought.mill) && (kind.needs !== "works" || game.sunk.length));
  let pick = random(game) * open.reduce((sum, [, kind]) => sum + kind.weight, 0);
  const [id, kind] = open.find(([, entry]) => (pick -= entry.weight) <= 0) || open[0];
  // Two rolls averaged: middling sizes are common, records are rare.
  const size = (random(game) + random(game)) / 2;
  const cm = kind.cm[0] + size * (kind.cm[1] - kind.cm[0]);
  const side = random(game) < 0.5;
  fishing.fish.push({
    id: fishing.nextFish++,
    kind: id,
    cm: Math.round(cm * 10) / 10,
    x: anywhere ? between(game, [60, 340]) : side ? -40 : 440,
    y: between(game, [130, 470]),
    angle: anywhere ? random(game) * 6.28 : side ? 0 : Math.PI,
    turn: 0,
    speed: 0,
    swim: random(game) * 100,
    mode: "roam",
    t: 0,
  });
}

const lengthOf = (fish) => 16 + Math.sqrt(fish.cm) * 5.2;
export { lengthOf };

function swim(fish, heading, speed, agility) {
  fish.angle += clamp(turnTo(fish.angle, heading), -agility, agility);
  fish.speed += (speed - fish.speed) * 0.08;
  fish.x += Math.cos(fish.angle) * fish.speed;
  fish.y += Math.sin(fish.angle) * fish.speed;
  fish.swim += 0.06 + fish.speed * 0.16;
}

function roam(game, fish) {
  const kind = FISH[fish.kind];
  fish.turn += (random(game) - 0.5) * 0.012;
  fish.turn *= 0.97;
  let heading = fish.angle + fish.turn;
  const out = fish.x < WATER.left + 14 || fish.x > WATER.right - 14 || fish.y < WATER.top + 14 || fish.y > WATER.bottom - 60;
  if (out) heading = Math.atan2(320 - fish.y, 200 - fish.x);
  // Glide, then a few strokes.
  const beat = 0.65 + 0.5 * Math.max(0, Math.sin(fish.swim * 0.35));
  swim(fish, heading, kind.speed * beat, out ? 0.035 : 0.05);
}

function flee(fish, fromX, fromY, ticks) {
  fish.mode = "flee";
  fish.t = ticks;
  fish.awayAngle = Math.atan2(fish.y - fromY, fish.x - fromX);
}

// ---- The rod ----------------------------------------------------------------

export function tipOf(rod) {
  return { x: 214 + rod.lean * 42, y: 548 + Math.abs(rod.lean) * 10 };
}

// A new press that landed on water, or any press at all during a fight.
export function pressRod(game, x, y) {
  const { rod } = game.fishing;
  rod.pressing = true;
  rod.pressFor = 0;
  if (rod.state === "idle") {
    rod.state = "aim";
    rod.t = 0;
    aimRod(game, x, y);
  } else if (rod.state === "bite") hook(game);
  else if (rod.state === "land") rod.next = { x, y, held: true };
  else if (rod.state === "wait") {
    const fish = game.fishing.fish.find((one) => one.id === rod.fish);
    // Far from the float means "cast there instead", unless a fish is already nosing
    // at it: then it's an early strike, and shouldn't cost the player their cast.
    if (distance(x, y, rod.x, rod.y) < 62 || fish?.mode === "nibble" || fish?.mode === "startled") return twitch(game);
    if (fish) fish.mode = "roam";
    Object.assign(rod, { state: "aim", t: 0, fish: null });
    game.events.push({ type: "retrieve", x: rod.x, y: rod.y });
    aimRod(game, x, y);
  }
}

export function aimRod(game, x, y) {
  const { rod } = game.fishing;
  rod.pointerX = x;
  if (rod.next) Object.assign(rod.next, { x, y });
  if (rod.state === "aim") {
    rod.aimX = clamp(x, WATER.left, WATER.right);
    rod.aimY = clamp(y, WATER.top, WATER.bottom - 30);
  }
}

export function releaseRod(game) {
  const { rod } = game.fishing;
  rod.pressing = false;
  if (rod.next) rod.next.held = false;
  if (rod.state !== "aim") return;
  const tip = tipOf(rod);
  Object.assign(rod, { state: "fly", t: 0, fromX: tip.x, fromY: tip.y, fish: null });
  rod.flight = Math.round(20 + distance(tip.x, tip.y, rod.aimX, rod.aimY) * 0.045);
  game.events.push({ type: "cast", x: tip.x, y: tip.y });
}

function splashDown(game) {
  const { rod, fish } = game.fishing;
  [rod.x, rod.y] = [rod.aimX, rod.aimY];
  // A float that lands on tin slides off into the nearest gap.
  let bounced = false;
  for (let pass = 0; pass < 12; pass++) {
    const under = game.works.things.find((thing) => distance(thing.x, thing.y, rod.x, rod.y) < THINGS[thing.kind].radius + 5);
    if (!under) break;
    if (!bounced) game.events.push({ type: "clonk", x: rod.x, y: rod.y });
    bounced = true;
    const angle = Math.atan2(rod.y - under.y, rod.x - under.x);
    const room = THINGS[under.kind].radius + 7;
    rod.x = clamp(under.x + Math.cos(angle) * room, WATER.left, WATER.right);
    rod.y = clamp(under.y + Math.sin(angle) * room, WATER.top, WATER.bottom - 30);
  }
  Object.assign(rod, { state: "wait", t: 0, call: 70, fish: null });
  game.events.push({ type: "plop", x: rod.x, y: rod.y });
  for (const one of fish) {
    if (one.mode === "roam" && distance(one.x, one.y, rod.x, rod.y) < 15) flee(one, rod.x, rod.y, 50);
  }
}

// A tug on the float. Draws fish in, unless one is already nosing at it.
function twitch(game) {
  const { rod } = game.fishing;
  const fish = game.fishing.fish.find((one) => one.id === rod.fish);
  game.events.push({ type: "twitch", x: rod.x, y: rod.y });
  rod.y = Math.min(rod.y + 7, WATER.bottom);
  rod.call = Math.max(rod.call, 0) + 45;
  rod.hop = 10;
  if (fish && fish.mode === "nibble") {
    fish.mode = "startled";
    fish.t = 46;
    fish.nibbles = Math.max(fish.nibbles, 1);
    game.events.push({ type: "startled", x: fish.x, y: fish.y });
  }
}

function invite(game) {
  const { rod, fish } = game.fishing;
  let best = null;
  let nearest = Math.min(rod.call, 190);
  for (const one of fish) {
    const gap = distance(one.x, one.y, rod.x, rod.y);
    if (one.mode === "roam" && gap < nearest && one.x > 0 && one.x < 400) [best, nearest] = [one, gap];
  }
  if (!best) return;
  best.mode = "come";
  best.nibbles = Math.min(FISH[best.kind].wary, 1 + Math.floor(random(game) * FISH[best.kind].wary));
  rod.fish = best.id;
  game.events.push({ type: "noticed", x: best.x, y: best.y });
}

function hook(game) {
  const { rod, fish } = game.fishing;
  const one = fish.find((entry) => entry.id === rod.fish);
  const kind = FISH[one.kind];
  one.mode = "fight";
  one.stamina = kind.stamina * (0.7 + (0.5 * one.cm) / midSize(one.kind));
  one.phase = "run";
  one.t = Math.round(between(game, kind.run));
  one.side = random(game) < 0.5 ? -1 : 1;
  Object.assign(rod, { state: "fight", t: 0, tension: 0.35, strain: 0, freeze: 5, pressing: true });
  game.events.push({ type: "hooked", x: rod.x, y: rod.y, cm: one.cm });
}

function fight(game, fish) {
  const { rod } = game.fishing;
  const kind = FISH[fish.kind];
  const reeling = rod.pressing;
  const tired = fish.stamina <= 0;
  if (--fish.t <= 0) {
    fish.phase = fish.phase === "run" ? "rest" : "run";
    fish.t = Math.round(between(game, kind[fish.phase]) * (tired && fish.phase === "rest" ? 2 : 1));
    if (fish.phase === "run") {
      fish.side = random(game) < 0.65 ? -fish.side : fish.side;
      if (fish.x < 90) fish.side = 1;
      if (fish.x > 310) fish.side = -1;
      if (!tired && kind.jumps && random(game) < kind.jumps) {
        fish.air = 34;
        game.events.push({ type: "leap", x: fish.x, y: fish.y, cm: fish.cm });
      }
      game.events.push({ type: "run", x: fish.x, y: fish.y, strength: kind.pull });
    }
  }
  const running = fish.phase === "run";
  const big = 0.85 + (0.25 * fish.cm) / midSize(fish.kind);
  const force = (running ? kind.pull * big : 0.08) * (tired ? 0.35 : 1);
  if (fish.air > 0 && --fish.air === 0) game.events.push({ type: "splash", x: fish.x, y: fish.y, cm: fish.cm });

  // Lean the rod away from where the fish is heading and it tires sooner.
  const lean = clamp(((rod.pointerX ?? 200) - 200) / 120, -1, 1);
  rod.lean += ((reeling ? lean : lean * 0.5) - rod.lean) * 0.15;
  const against = running ? Math.max(0, -fish.side * rod.lean) : 0;

  const homeward = Math.atan2(HOME.y - fish.y, HOME.x - fish.x);
  const weave = (kind.weave || 0.35) * Math.sin(rod.t * 0.13);
  const away = homeward + Math.PI + fish.side * (0.75 + weave);
  const run = force * (reeling ? 0.9 : 2.1);
  const reel = reeling ? (running && !tired ? 0.45 : 1.5) * (1.15 - force * 0.5) : 0;
  const vx = Math.cos(away) * run + Math.cos(homeward) * reel - (against * fish.side) * 0.5;
  const vy = Math.sin(away) * run + Math.sin(homeward) * reel;
  fish.vx += (vx - fish.vx) * 0.14;
  fish.vy += (vy - fish.vy) * 0.14;
  fish.x = clamp(fish.x + fish.vx, WATER.left, WATER.right);
  fish.y = clamp(fish.y + fish.vy, WATER.top, HOME.y);
  const facing = running && !tired ? away : homeward + Math.sin(rod.t * 0.25) * 0.5;
  fish.angle += turnTo(fish.angle, facing) * 0.16;
  fish.swim += running ? 0.5 : 0.22;
  fish.speed = Math.hypot(fish.vx, fish.vy);

  if (running) fish.stamina -= (reeling ? 1.15 : 0.7) * (1 + against * 0.9);
  else if (reeling) fish.stamina -= 0.35;
  const goal = reeling ? 0.36 + force * 0.92 * (1 - against * 0.3) + (fish.air > 0 ? 0.4 : 0) : force * 0.28;
  rod.tension += (goal - rod.tension) * (goal > rod.tension ? 0.045 : 0.1);
  rod.strain = clamp(rod.strain + (rod.tension > 1 ? 1 / 42 : -1 / 30), 0, 1);
  [rod.x, rod.y] = [fish.x, fish.y];
  if (rod.strain >= 1) {
    game.events.push({ type: "snapped", x: fish.x, y: fish.y, kind: fish.kind });
    game.fishing.lost++;
    flee(fish, HOME.x, HOME.y, 150);
    fish.gone = true;
    Object.assign(rod, { state: "idle", t: 0, fish: null, tension: 0, strain: 0, pressing: false });
  } else if (distance(fish.x, fish.y, HOME.x, HOME.y) < 30) {
    Object.assign(fish, { mode: "landing", fromX: fish.x, fromY: fish.y });
    Object.assign(rod, { state: "land", t: 0, tension: 0, strain: 0 });
    game.events.push({ type: "lifted", x: fish.x, y: fish.y, cm: fish.cm });
  }
}

export function priceOf(fish) {
  return Math.max(0.5, Math.round(FISH[fish.kind].price * (fish.cm / midSize(fish.kind)) ** 1.4 * 10) / 10);
}

function land(game, fish) {
  const { fishing } = game;
  const before = fishing.caught[fish.kind];
  const price = priceOf(fish);
  fishing.caught[fish.kind] = { count: (before?.count || 0) + 1, best: Math.max(before?.best || 0, fish.cm) };
  fishing.total++;
  game.money += price;
  game.earned.fishing += price;
  fishing.fish = fishing.fish.filter((one) => one !== fish);
  Object.assign(fishing.rod, { state: "idle", t: 0, fish: null, pressing: false });
  game.events.push({ type: "caught", kind: fish.kind, cm: fish.cm, price, first: !before, record: Boolean(before && fish.cm > before.best), x: HOME.x, y: HOME.y });
  // A cast begun while the fish was still in the air.
  const { next } = fishing.rod;
  fishing.rod.next = null;
  if (next) {
    pressRod(game, next.x, next.y);
    if (!next.held) releaseRod(game);
  }
}

// ---- One tick ---------------------------------------------------------------

export function tickFishing(game) {
  const { fishing } = game;
  const { rod } = fishing;
  if (rod.freeze > 0) return void rod.freeze--;
  rod.t++;
  if (rod.pressing) rod.pressFor++;
  if (rod.hop > 0) rod.hop--;
  if (rod.state !== "fight") rod.lean *= 0.9;
  while (fishing.fish.length < COUNT) spawn(game, game.tick < 2);

  if (rod.state === "fly" && rod.t >= rod.flight) splashDown(game);
  else if (rod.state === "wait" || rod.state === "bite") {
    const one = fishing.fish.find((fish) => fish.id === rod.fish);
    if (!one) {
      rod.fish = null;
      rod.call += 0.8;
      if (rod.t % 12 === 0) invite(game);
    }
    // Keep holding to bring the float home.
    if (rod.state === "wait" && rod.pressing && rod.pressFor > 22) {
      const angle = Math.atan2(HOME.y - rod.y, HOME.x - rod.x);
      rod.x += Math.cos(angle) * 3.4;
      rod.y += Math.sin(angle) * 3.4;
      if (rod.pressFor % 8 === 0) game.events.push({ type: "retrieve", x: rod.x, y: rod.y });
      if (one) [one.mode, rod.fish] = ["roam", null];
      if (distance(rod.x, rod.y, HOME.x, HOME.y) < 34) Object.assign(rod, { state: "idle", t: 0, pressing: false });
    }
  }

  for (const fish of [...fishing.fish]) {
    const kind = FISH[fish.kind];
    const nose = lengthOf(fish) * 0.5 + 3;
    const gap = distance(fish.x, fish.y, rod.x, rod.y);
    const facing = Math.atan2(rod.y - fish.y, rod.x - fish.x);
    if (fish.mode === "roam") roam(game, fish);
    else if (fish.mode === "flee") {
      swim(fish, fish.awayAngle, 2.4, 0.2);
      if (--fish.t <= 0) fish.mode = "roam";
      if (fish.gone && (fish.x < -40 || fish.x > 440 || fish.y < 40 || fish.t <= 0)) fishing.fish = fishing.fish.filter((one) => one !== fish);
      else if (!fish.gone) {
        fish.x = clamp(fish.x, WATER.left, WATER.right);
        fish.y = clamp(fish.y, WATER.top, WATER.bottom - 20);
      }
    } else if (fish.mode === "come") {
      swim(fish, facing, Math.min(1.5, 0.5 + gap * 0.014), 0.09);
      if (gap < nose + 3) [fish.mode, fish.t] = ["nibble", 26 + Math.round(random(game) * 34)];
    } else if (fish.mode === "startled") {
      swim(fish, facing + Math.PI, 0.9, 0.05);
      if (--fish.t <= 0) fish.mode = "come";
    } else if (fish.mode === "nibble") {
      fish.angle += turnTo(fish.angle, facing) * 0.2;
      fish.swim += 0.08;
      if (--fish.t <= 0) {
        if (fish.nibbles > 0) {
          fish.nibbles--;
          fish.t = 28 + Math.round(random(game) * 42);
          rod.dip = 9;
          game.events.push({ type: "nibble", x: rod.x, y: rod.y });
        } else {
          fish.mode = "bite";
          fish.t = kind.window;
          fish.vx = fish.vy = 0;
          Object.assign(rod, { state: "bite", t: 0 });
          game.events.push({ type: "bite", x: rod.x, y: rod.y });
        }
      }
    } else if (fish.mode === "bite") {
      fish.swim += 0.4;
      if (--fish.t <= 0) {
        flee(fish, rod.x, rod.y, 70);
        Object.assign(rod, { state: "wait", t: 0, fish: null, call: 60 });
        game.events.push({ type: "missed", x: rod.x, y: rod.y });
      }
    } else if (fish.mode === "fight") fight(game, fish);
    else if (fish.mode === "landing" && rod.t >= LANDING) land(game, fish);
  }
  if (rod.dip > 0) rod.dip--;
}
