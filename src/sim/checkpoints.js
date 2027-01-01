// Named situations for testing. Built by playing the real rules, never by faking results.
import { buy, createGame, readyGroups, sink, tickGame } from "./game.js";
import { find, finishTape, handleOf } from "./works.js";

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
  if (type === "press") return { points: Array(8).fill([0, 0]), turned: 0, worked: true };
  if (type === "pull") return { points: Array.from({ length: 20 }, (_, i) => [0, Math.min(56, i * 3.6)]), turned: 0, worked: true };
  const radius = type === "key" ? 13 : 20;
  const ticks = Math.round(turns * 32);
  const points = Array.from({ length: ticks + 1 }, (_, i) => [Math.cos((i / 32) * Math.PI * 2) * radius, Math.sin((i / 32) * Math.PI * 2) * radius]);
  return { points, turned: turns * Math.PI * 2 };
}
export function teach(game, hand, plan) {
  let start = 0;
  const touches = plan.map(([target, turns]) => {
    const thing = find(game.works, target.id);
    const touch = { target: thing.id, start, ...stroke(handleOf(thing).type, turns) };
    start += touch.points.length + 12;
    return touch;
  });
  finishTape(game.works, hand, touches);
  hand.hx = hand.x - 20;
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
  if (!["start", "shop", "saved", "chores"].includes(name)) game.tips = { milled: 1, stamped: 1, tooted: 1, learned: name === "hands" ? 0 : 1, wound: 1 };
  tickGame(game, []);
  CHECKPOINTS[name](game);
  return game;
}
