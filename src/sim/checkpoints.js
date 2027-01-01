// Named situations for testing. Built by playing the real rules, never by faking results.
import { buy, createGame, readyGroups, sink, tickGame } from "./game.js";
import { find, finishTape, handleOf, plain } from "./works.js";

const put = (game, kind, x, y) => {
  game.money += 1e60;
  const thing = buy(game, kind);
  game.money = 0;
  Object.assign(thing, { x, y, arrive: 0 });
  if (kind === "hand") Object.assign(thing, { hx: x - 20, hy: y });
  return thing;
};

// A neat stroke, the kind a practiced player would make.
export function stroke(type, turns = 1) {
  if (type === "scrub") return { points: Array.from({ length: turns * 9 + 5 }, (_, i) => [0, Math.sin((i / 18) * Math.PI * 2) * 15]), turned: 0, worked: true };
  if (type === "hold") return { points: Array(turns * 50 + 2).fill([0, 0]), turned: 0, worked: true };
  if (type === "press") return { points: Array(8).fill([0, 0]), turned: 0, worked: true };
  if (type === "carry") return { points: Array.from({ length: 22 }, (_, i) => [turns[0] * Math.min(1, i / 16), turns[1] * Math.min(1, i / 16)]), turned: 0, worked: true };
  if (type === "pull") return { points: Array.from({ length: 20 }, (_, i) => [0, Math.min(56, i * 3.6)]), turned: 0, worked: true };
  const radius = type === "key" ? 13 : 20;
  const ticks = Math.round(turns * 32);
  const points = Array.from({ length: ticks + 1 }, (_, i) => [Math.cos((i / 32) * Math.PI * 2) * radius, Math.sin((i / 32) * Math.PI * 2) * radius]);
  return { points, turned: turns * Math.PI * 2 };
}
export function teach(game, hand, plan) {
  let start = 0;
  const touches = plan.map(([target, turns]) => {
    if (target === "lamp") {
      const touch = { target, start, at: turns, points: Array(56).fill([0, 0]), worked: true };
      start += touch.points.length + 12;
      return touch;
    }
    const thing = find(game.works, target.id);
    const way = handleOf(thing).type === "flick" ? throwTo : null;
    const touch = { target: thing.id, start, ...(way ? throwTo(...turns) : stroke(handleOf(thing).type, turns)) };
    start += touch.points.length + 12;
    return touch;
  });
  finishTape(game.works, hand, touches);
  hand.hx = hand.x - 20;
}
// A flick that comes down at a given offset.
function throwTo(dx, dy) {
  return { points: [...Array(3).fill([0, 0]), ...Array.from({ length: 5 }, (_, i) => [((i + 1) * dx) / 24, ((i + 1) * dy) / 24])], turned: 0, worked: true };
}
const run = (game, seconds) => {
  for (let i = 0; i < seconds * 60; i++) tickGame(game, []);
};
function closed(game) {
  const mill = put(game, "mill", 120, 240);
  const stamp = put(game, "stamp", 215, 215);
  const horn = put(game, "horn", 300, 250);
  const a = put(game, "hand", 165, 312);
  const b = put(game, "hand", 246, 322);
  teach(game, a, [[mill, 4], [b, 2]]);
  teach(game, b, [[stamp, 1], [horn, 1], [a, 2]]);
  run(game, 6);
}

// Kind, place, which hand works it, and how much of it or where to throw.
const HEAP = [
  ["horn", 60, 120, 0, 1],
  ["exporter", 340, 120, 3, {to: 10}],
  ["copier", 60, 199, 0, 2],
  ["exporter", 340, 199, 3, {to: 8}],
  ["stamp", 60, 280, 4, 1],
  ["stamp", 340, 280, 5, 1],
  ["stamp", 60, 359, 6, 1],
  ["mill", 340, 359, 7, 3],
  ["laundry", 60, 440, 8, 8],
  ["mill", 340, 440, 9, 2],
  ["laundry", 60, 519, 10, 5],
  ["laundry", 340, 519, 9, 2],
];
function fill(game) {
  const machines = HEAP.map(([kind, x, y]) => put(game, kind, x, y));
  const hands = [120, 199, 280, 359, 440, 519].flatMap((y) => [put(game, "hand", 151, y), put(game, "hand", 249, y)]);
  run(game, 1);
  for (const [i, hand] of hands.entries()) {
    const jobs = HEAP.flatMap(([, , , by, how], m) => (by === i ? [[machines[m], how.to === undefined ? how : [machines[how.to].x - machines[m].x, machines[how.to].y - machines[m].y]]] : []));
    teach(game, hand, [...jobs, [hands[i ^ 1], 1.5]]);
  }
  run(game, 20);
}

export const CHECKPOINTS = {
  start: () => {},
  shop: (game) => ((game.fishing.total = 4), (game.money = 40)),
  saved: (game) => {
    game.fishing.total = 9;
    game.fishing.caught = { perch: { count: 3, best: 28.1 }, rudd: { count: 3, best: 24.4 }, bleak: { count: 3, best: 13.2 } };
    game.money = 140;
  },
  chores: (game) => {
    game.fishing.total = 8;
    put(game, "mill", 120, 250);
    put(game, "stamp", 230, 210);
    put(game, "horn", 290, 330);
    game.money = 50;
  },
  hands: (game) => {
    CHECKPOINTS.chores(game);
    put(game, "hand", 190, 310);
    put(game, "hand", 200, 420);
  },
  // The three newer contraptions, with something on every tray.
  counter: (game) => {
    game.fishing.total = 8;
    put(game, "mill", 62, 150);
    put(game, "stamp", 62, 240);
    put(game, "laundry", 62, 330);
    put(game, "exporter", 170, 400);
    put(game, "copier", 330, 300);
    put(game, "horn", 330, 160);
    for (const [i, kind] of ["stamp", "laundry", "exporter", "copier"].entries()) game.works.things.find((thing) => thing.kind === kind).tray = Array.from({ length: 4 }, () => ({ ...plain(0.8 * 5 ** (i % 2)), stamped: kind === "laundry" }));
    put(game, "hand", 200, 250);
  },
  // A pond with no room left: one works of 24, all running, over works of several kinds.
  heap: (game) => {
    CHECKPOINTS.deep(game);
    fill(game);
  },
  // The same, with a dozen big works already below.
  abyss: (game) => {
    for (let i = 0; i < 12; i++) {
      game.fishing.total = 8;
      if (i % 3) closed(game);
      else fill(game);
      sink(game, readyGroups(game)[0]);
      run(game, 5);
    }
    fill(game);
  },
  // Everything in the tackle box, affordable, over works of several kinds.
  rich: (game) => {
    CHECKPOINTS.deep(game);
    game.bought = { mill: 1, stamp: 1, hand: 1, horn: 1, laundry: 1, exporter: 1, copier: 1 };
    game.money = 1e15;
  },
  // One works sunk, one finished, and everything that works the pond, waiting to be used.
  yard: (game) => {
    CHECKPOINTS.sunk(game);
    closed(game);
    put(game, "box", 70, 440);
    put(game, "school", 165, 500);
    put(game, "ditto", 340, 440);
    put(game, "hand", 200, 420);
    put(game, "hand", 262, 455);
    game.money = 90000;
  },
  // Two hands that wind each other: one buys and teaches, the other holds the lamps.
  crew: (game) => {
    CHECKPOINTS.heap(game);
    sink(game, readyGroups(game)[0]);
    closed(game);
    sink(game, readyGroups(game)[0]);
    const tools = [put(game, "box", 60, 430), put(game, "school", 60, 510)];
    const [a, b] = [put(game, "hand", 135, 490), put(game, "hand", 200, 450)];
    teach(game, a, [[tools[0], [150, -110]], [tools[1], 3], [b, 2.2]]);
    teach(game, b, [["lamp", [0, -80]], [a, 1.8]]);
    game.money = 1e12;
  },
  // Two hands by the jetty, where the rod is in reach.
  rod: (game) => {
    game.fishing.total = 8;
    put(game, "hand", 250, 500);
    put(game, "hand", 140, 470);
  },
  ready: (game) => {
    game.fishing.total = 8;
    closed(game);
  },
  sunk: (game) => {
    CHECKPOINTS.ready(game);
    sink(game, readyGroups(game)[0]);
    run(game, 5);
  },
  deep: (game) => {
    for (let i = 0; i < 6; i++) {
      game.fishing.total = 8;
      closed(game);
      sink(game, readyGroups(game)[0]);
      run(game, 2);
    }
  },
  crowd: (game) => {
    CHECKPOINTS.sunk(game);
    const kinds = ["mill", "stamp", "horn", "hand", "hand", "mill", "stamp", "hand", "mill", "horn", "hand", "stamp"];
    kinds.forEach((kind, i) => put(game, kind, 80 + (i % 4) * 82, 150 + Math.floor(i / 4) * 110));
    run(game, 3);
  },
};
export function checkpoint(name, seed) {
  if (!CHECKPOINTS[name]) throw new Error(`Unknown checkpoint "${name}". Known: ${Object.keys(CHECKPOINTS).join(", ")}`);
  const game = createGame(seed);
  if (!["start", "shop", "saved", "chores"].includes(name)) game.tips = { milled: 1, stamped: 1, tooted: 1, learned: name === "hands" ? 0 : 1, wound: 1, ...(name !== "counter" && { washed: 1, flung: 1, copied: 1 }) };
  tickGame(game, []);
  CHECKPOINTS[name](game);
  return game;
}
