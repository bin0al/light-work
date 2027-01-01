// In a file of its own because it's slow, and test files run side by side.
import { test } from "node:test";
import assert from "node:assert/strict";
import { THINGS } from "../src/data/things.js";
import { pack, unpack } from "../src/save.js";
import { checkpoint } from "../src/sim/checkpoints.js";
import { tickGame } from "../src/sim/game.js";

const run = (game, ticks, pointer) => {
  for (let i = 0; i < ticks; i++) {
    const at = pointer?.(i);
    tickGame(game, at ? [{ id: 1, down: true, ...at }] : []);
  }
};
const lift = (game, x, y) => tickGame(game, [{ id: 1, x, y, down: false }]);
const overlap = (a, b) => 1 - Math.hypot(a.x - b.x, a.y - b.y) / (THINGS[a.kind].radius + THINGS[b.kind].radius);

test("nothing dropped anywhere on a crowded pond ends up on top of something else", () => {
  const start = pack(checkpoint("heap", 1));
  const grips = { mill: [-30, 0], stamp: [0, 32], horn: [-38, -12], hand: [-20, 0], laundry: [-33, 12], exporter: [-36, -33], copier: [-33, 30] };
  for (const size of [24, 16]) for (let i = 0; i < size; i += 3) for (let j = 0; j < size; j++) {
    if (i === j) continue;
    const { game } = unpack(start);
    const { works } = game;
    works.things = works.things.slice(24 - size);
    const [thing, to] = [works.things[i], works.things[j]];
    const [gx, gy] = grips[thing.kind];
    const from = { x: thing.x + gx, y: thing.y + gy };
    const goal = { x: to.x + gx, y: to.y + gy };
    run(game, 12, (k) => ({ x: from.x + ((goal.x - from.x) * k) / 11, y: from.y + ((goal.y - from.y) * k) / 11 }));
    lift(game, goal.x, goal.y);
    run(game, 240);
    for (const a of works.things) for (const b of works.things) if (a.id < b.id) assert.ok(overlap(a, b) < 0.25, `${size} afloat, ${thing.kind} onto ${to.kind}: ${a.kind} and ${b.kind} overlap ${overlap(a, b).toFixed(2)}`);
  }
});
