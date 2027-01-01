// In a file of its own because it's slow, and test files run side by side.
import { test } from "node:test";
import assert from "node:assert/strict";

test("five-part works fall behind bigger ones by the fifth", async () => {
  const { simulate } = await import("../tools/harness/sim.mjs");
  const at = async (bot) => (await simulate({ bot, runs: 1, seed: 1, minutes: 30 })).results[0];
  const [five, heap] = [await at("five"), await at("heap")];
  assert.ok(heap.works[4].rate > five.works[4].rate * 20, `${heap.works[4].rate} against ${five.works[4].rate}`);
  assert.ok(heap.earned > five.earned * 20);
});
