// In a file of its own because it's slow, and test files run side by side.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkpoint } from "../src/sim/checkpoints.js";
import { nudge, tickGame } from "../src/sim/game.js";

const run = (game, ticks, pointer) => {
  for (let i = 0; i < ticks; i++) {
    const at = pointer?.(i);
    tickGame(game, at ? [{ id: 1, down: true, ...at }] : []);
  }
};

test("arrow keys carry a thing past its neighbours, on any pond", () => {
  for (const name of ["crowd", "heap"]) {
    const start = checkpoint(name, 1);
    const count = start.works.things.length;
    for (let i = 0; i < count; i++) {
      const game = structuredClone(start);
      const thing = game.works.things[i];
      const from = { x: thing.x, y: thing.y };
      const to = { x: thing.x, y: thing.y > 300 ? 130 : 490 };
      const step = Math.sign(to.y - thing.y) * 3;
      while (Math.abs(thing.y - to.y) > 3) (nudge(game, thing.id, 0, step), run(game, 1));
      assert.ok(thing.dragged);
      run(game, 200);
      assert.ok(!thing.dragged && !game.carry);
      assert.ok(Math.hypot(thing.x - to.x, thing.y - to.y) < 110, `${name} ${thing.kind} ${i} went from ${from.x},${from.y} to ${thing.x},${thing.y}`);
    }
  }
});
