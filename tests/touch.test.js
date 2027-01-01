// A finger covers what it points at. These play the way a thumb does.
import { test } from "node:test";
import assert from "node:assert/strict";
import { THINGS } from "../src/data/things.js";
import { checkpoint } from "../src/sim/checkpoints.js";
import { tickGame } from "../src/sim/game.js";
import { addThing, handleOf, plain } from "../src/sim/works.js";

const KINDS = Object.keys(THINGS);
// One thing alone in the middle of a quiet pond, with something on its tray.
function alone(kind, x = 200, y = 320) {
  const game = checkpoint("shop", 1);
  game.works.things = [];
  const thing = addThing(game.works, kind, x, y);
  if (THINGS[kind].tray) thing.tray = [plain(1), plain(1), plain(1)];
  return { game, thing };
}
const hold = (game, at, ticks, by = "touch") => {
  const seen = [];
  for (let i = 0; i < ticks; i++) {
    const { x, y } = typeof at === "function" ? at(i) : at;
    tickGame(game, [{ id: 1, x, y, down: true, by }]);
    seen.push(...game.events.map((event) => event.type));
  }
  return seen;
};
const lift = (game, { x, y }, by = "touch") => (tickGame(game, [{ id: 1, x, y, down: false, by }]), game.events.map((event) => event.type));
const glide = (from, to, ticks) => (i) => ({ x: from.x + ((to.x - from.x) * (i + 1)) / ticks, y: from.y + ((to.y - from.y) * (i + 1)) / ticks });
const rest = (game, ticks) => { for (let i = 0; i < ticks; i++) tickGame(game, []); };
const DONE = ["milled", "tooted", "wound", "washed", "flung", "copied"];

test("holding still on any handle but the lid picks the whole thing up", () => {
  for (const kind of KINDS.filter((kind) => kind !== "copier")) {
    const { game, thing } = alone(kind);
    const at = handleOf(thing);
    // Nobody's thumb is perfectly still.
    const seen = hold(game, (i) => ({ x: at.x + Math.sin(i) * 3, y: at.y + Math.cos(i * 0.7) * 3 }), 32);
    assert.ok(seen.includes("picked"), kind);
    const to = { x: 120, y: 240 };
    seen.push(...hold(game, glide(at, to, 20), 20), ...lift(game, to));
    rest(game, 60);
    assert.ok(Math.abs(thing.x - 200 - (to.x - at.x)) < 8 && thing.y < 260, `${kind} went to ${thing.x},${thing.y}`);
    assert.ok(!seen.some((type) => DONE.includes(type)), `${kind} also did its job`);
    assert.equal(thing.holder, null);
  }
});

test("the lid still copies when held, and sliding off it picks the Photocopier up", () => {
  const held = alone("copier");
  const lid = handleOf(held.thing);
  const seen = hold(held.game, (i) => ({ x: lid.x + Math.sin(i * 0.3) * 6, y: lid.y }), 120);
  seen.push(...lift(held.game, lid));
  assert.ok(seen.includes("copied") && !seen.includes("picked"));
  assert.ok(Math.hypot(held.thing.x - 200, held.thing.y - 320) < 1);

  const slid = alone("copier");
  const to = { x: lid.x - 90, y: lid.y };
  const moved = [...hold(slid.game, glide(lid, to, 24), 24), ...lift(slid.game, to)];
  rest(slid.game, 60);
  assert.ok(moved.includes("picked") && !moved.includes("copied"));
  assert.equal(slid.thing.tray.length, 3);
  assert.ok(slid.thing.x < 150);
});

test("every gesture still works under a finger", () => {
  const gestures = {
    mill: [(at) => (i) => ({ x: at.x + Math.cos(i / 6) * 20, y: at.y + Math.sin(i / 6) * 20 }), 80, "milled"],
    stamp: [(at) => () => at, 8, "stamped"],
    horn: [(at) => (i) => ({ x: at.x, y: at.y + Math.min(58, i * 3) }), 40, "tooted"],
    laundry: [(at) => (i) => ({ x: at.x, y: at.y + Math.sin(i / 3) * 15 }), 60, "washed"],
    exporter: [(at) => (i) => ({ x: at.x, y: at.y - i * 9 }), 8, "flung"],
  };
  for (const [kind, [path, ticks, done]] of Object.entries(gestures)) {
    const { game, thing } = alone(kind);
    if (kind === "laundry") thing.tray = thing.tray.map((good) => ({ ...good, stamped: true }));
    const along = path(handleOf(thing));
    const seen = [...hold(game, along, ticks), ...lift(game, along(ticks - 1))];
    assert.ok(seen.includes(done), `${kind}: ${seen}`);
    assert.ok(!seen.includes("picked"), `${kind} was picked up by mistake`);
  }
});

test("a pause in the middle of cranking doesn't pick anything up", () => {
  const { game, thing } = alone("mill");
  const at = handleOf(thing);
  const round = (i) => ({ x: at.x + Math.cos(i / 6) * 20, y: at.y + Math.sin(i / 6) * 20 });
  const seen = [...hold(game, round, 50), ...hold(game, round(49), 90), ...hold(game, (i) => round(i + 50), 50)];
  assert.ok(seen.includes("milled") && !seen.includes("picked"));
});

test("a clumsy thumb aimed at the middle always gets hold of the thing, and never casts", () => {
  for (const kind of KINDS) for (let turn = 0; turn < 12; turn++) for (const off of [0, 15, 30, 45]) {
    const { game, thing } = alone(kind);
    const at = { x: 200 + Math.cos(turn / 1.91) * off, y: 320 + Math.sin(turn / 1.91) * off };
    const to = { x: at.x - 80, y: at.y - 60 };
    if (kind !== "copier") hold(game, at, 30);
    hold(game, glide(at, to, 20), 20);
    lift(game, to);
    rest(game, 40);
    assert.ok(thing.x < 150, `${kind} at ${Math.round(at.x)},${Math.round(at.y)} stayed at ${thing.x}`);
    assert.equal(game.fishing.rod.state, "idle");
  }
});

test("just beside a thing is still water when a fish is biting, and for a mouse", () => {
  const press = (by, state) => {
    const { game, thing } = alone("mill");
    const [fish] = game.fishing.fish;
    if (state === "wait") (Object.assign(game.fishing.rod, { state, fish: fish.id }), (fish.mode = "nibble"));
    hold(game, { x: thing.x - THINGS.mill.radius - 8, y: thing.y }, 1, by);
    return game.pointers[1].job;
  };
  assert.equal(press("touch", "idle"), "drag");
  assert.equal(press("touch", "wait"), "rod");
  assert.equal(press("mouse", "idle"), "rod");
});

test("held and let go again, nothing happens: no lesson, no move", () => {
  const { game, thing } = alone("hand");
  const glove = { x: thing.x - 20, y: thing.y };
  const seen = [...hold(game, glove, 40), ...lift(game, glove)];
  assert.ok(seen.includes("picked"));
  assert.equal(game.lesson, null);
  assert.deepEqual([thing.x, thing.y, thing.dragged, thing.lifting], [200, 320, false, 0]);
  // A tap still starts one.
  hold(game, glove, 4);
  lift(game, glove);
  assert.equal(game.lesson?.hand, thing.id);
});

test("what's carried rises out from under the finger, and a small nudge stays small", () => {
  const { game, thing } = alone("mill");
  hold(game, { x: 200, y: 320 }, 30);
  hold(game, glide({ x: 200, y: 320 }, { x: 212, y: 320 }, 6), 6);
  assert.ok(Math.abs(thing.y - 320) < 10 && Math.abs(thing.x - 212) < 1);
  hold(game, glide({ x: 212, y: 320 }, { x: 300, y: 320 }, 20), 20);
  assert.ok(thing.y < 280, `still under the finger at ${thing.y}`);
  // The bottom of the pond is still within reach.
  hold(game, glide({ x: 300, y: 320 }, { x: 200, y: 575 }, 20), 20);
  lift(game, { x: 200, y: 575 });
  rest(game, 60);
  assert.ok(thing.y > 510);
});
