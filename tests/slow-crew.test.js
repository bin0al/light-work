// The two long runs with nobody touching anything, as tools/harness/sim.mjs plays them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate } from "../tools/harness/sim.mjs";

test("from the heap, hands buy, teach and sink at least three works in a row, and cover half the pond", async () => {
  const { results: [{ handsOff }] } = await simulate({ bot: "crew", runs: 1, seed: 1 });
  assert.ok(handsOff.sank.length >= 20, `${handsOff.sank.length} sank`);
  assert.ok(handsOff.sank.at(-1).at > 80, `nothing sank after ${handsOff.sank.at(-1).at} minutes`);
  assert.ok(handsOff.taught >= 12 && handsOff.bought >= 24);
  assert.ok(handsOff.peak >= 0.5, `${handsOff.peak} covered`);
});
test("from one small works, copies cover half the pond", async () => {
  const { results: [{ handsOff }] } = await simulate({ bot: "ditto", runs: 1, seed: 1 });
  assert.ok(handsOff.sank.length >= 12 && handsOff.copied >= 12);
  assert.ok(handsOff.sank.at(-1).at > 40, `nothing sank after ${handsOff.sank.at(-1).at} minutes`);
  assert.ok(handsOff.peak >= 0.5, `${handsOff.peak} covered`);
});
test("wherever the crew is set up, it never gets stuck", async () => {
  // Half an hour each, in every place the bot knows but the one above.
  const { results } = await simulate({ bot: "crew", runs: 5, seed: 2, minutes: 30 });
  for (const { seed, handsOff } of results) assert.ok(handsOff.sank.at(-1)?.at > 24, `setup ${seed} last sank something at ${handsOff.sank.at(-1)?.at}`);
});
