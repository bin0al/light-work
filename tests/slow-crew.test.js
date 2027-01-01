// The two long runs with nobody touching anything, as tools/harness/sim.mjs plays them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate } from "../tools/harness/sim.mjs";

test("from the heap, hands buy, teach and sink at least three works in a row, and cover half the pond", async () => {
  const { results: [{ handsOff }] } = await simulate({ bot: "crew", runs: 1, seed: 1 });
  assert.ok(handsOff.sank.length >= 3, `${handsOff.sank.length} sank`);
  assert.ok(handsOff.taught >= 12 && handsOff.bought >= 24);
  assert.ok(handsOff.peak >= 0.5, `${handsOff.peak} covered`);
});
test("from one small works, copies cover half the pond", async () => {
  const { results: [{ handsOff }] } = await simulate({ bot: "ditto", runs: 1, seed: 1 });
  assert.ok(handsOff.sank.length >= 3 && handsOff.copied >= 4);
  assert.ok(handsOff.peak >= 0.5, `${handsOff.peak} covered`);
});
