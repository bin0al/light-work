import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { THINGS } from "../src/data/things.js";
import { money } from "../src/format.js";
import { pack, unpack } from "../src/save.js";
import { checkpoint } from "../src/sim/checkpoints.js";
import { priceOf } from "../src/sim/fishing.js";
import { buy, coverage, createGame, multiplierOf, nudge, priceFor, putBack, readyGroups, sink, sunkRate, tickGame } from "../src/sim/game.js";
import { addThing, find, groups, handleOf, isTended, keptShare, nextFor, plain, ROD, tapeAt } from "../src/sim/works.js";

const run = (game, ticks, pointer) => {
  for (let i = 0; i < ticks; i++) {
    const at = pointer?.(i);
    tickGame(game, at ? [{ id: 1, down: true, ...at }] : []);
  }
};
const lift = (game, x, y) => tickGame(game, [{ id: 1, x, y, down: false }]);
const circle = (thing, r = 20, pace = 34) => (i) => {
  const handle = handleOf(thing);
  return { x: handle.x + Math.cos((i / pace) * Math.PI * 2) * r, y: handle.y + Math.sin((i / pace) * Math.PI * 2) * r };
};
const of = (game, kind) => game.works.things.filter((thing) => thing.kind === kind);
const shown = (game) => JSON.stringify({ ...game, pointers: 0 });

test("the same seed and input give the same game", () => {
  const play = () => {
    const game = createGame(7);
    run(game, 3000, (i) => (i % 90 < 30 ? { x: 120 + (i % 7) * 20, y: 300 } : null));
    return shown(game);
  };
  assert.equal(play(), play());
});

test("a turn of the crank makes a minnow, and wiggling it doesn't", () => {
  const game = checkpoint("chores", 1);
  const [mill] = of(game, "mill");
  let made = 0;
  const count = () => (made += game.events.filter((event) => event.type === "milled").length);
  for (let i = 0; i <= 34 * 3 + 2; i++) (tickGame(game, [{ id: 1, down: true, ...circle(mill)(i) }]), count());
  assert.equal(made, 3);
  made = 0;
  for (let i = 0; i < 300; i++) (tickGame(game, [{ id: 1, down: true, ...circle(mill)(i % 20 < 10 ? i % 20 : 20 - (i % 20)) }]), count());
  assert.equal(made, 0);
});

test("a spare hand replays the stroke it was shown, wobble and all", () => {
  const game = checkpoint("hands", 1);
  const [mill] = of(game, "mill");
  const [hand] = of(game, "hand");
  run(game, 3, () => ({ x: hand.x - 21, y: hand.y }));
  lift(game, hand.x - 21, hand.y);
  assert.ok(game.lesson, "a tap on the glove starts a lesson");
  const shownPoints = [];
  const handle = handleOf(mill);
  run(game, 100, (i) => {
    const point = circle(mill, 16 + Math.sin(i * 0.7) * 5)(i);
    shownPoints.push([point.x - handle.x, point.y - handle.y]);
    return point;
  });
  lift(game, handle.x, handle.y);
  run(game, 140);
  assert.equal(game.lesson, null, "the lesson ends by itself");
  const [touch] = hand.tape.touches;
  for (let i = 0; i < 90; i++) for (const axis of [0, 1]) assert.ok(Math.abs(touch.points[i][axis] - shownPoints[i][axis]) < 0.06);
  // Moving the mill moves the stroke with it.
  mill.x += 12;
  const moved = tapeAt(game.works, hand, 40);
  assert.ok(Math.abs(moved.x - (handleOf(mill).x + touch.points[40][0])) < 0.01);
  assert.equal(isTended(game.works, mill), true);
});

test("a hand runs down, stops, and starts again when its key is turned", () => {
  const game = checkpoint("ready", 1);
  const [a, b] = of(game, "hand");
  a.owner = null;
  b.owner = null;
  run(game, 60 * 26);
  assert.equal(a.spring, 0);
  const before = game.money;
  run(game, 300);
  assert.equal(game.money, before, "nothing is earned while everything is run down");
  run(game, 70, circle(a, 12));
  assert.ok(a.spring > 3);
});

test("two hands that wind each other need nobody", () => {
  const game = checkpoint("ready", 1);
  for (const hand of of(game, "hand")) assert.ok(keptShare(game.works, hand) >= 1);
  run(game, 60 * 300);
  assert.equal(readyGroups(game).length, 1);
  for (const hand of of(game, "hand")) assert.ok(hand.spring > 5, "springs hold after five minutes");
});

test("an untended handle keeps a group afloat", () => {
  const game = checkpoint("ready", 1);
  of(game, "horn")[0].owner = null;
  run(game, 20);
  assert.equal(readyGroups(game).length, 0);
});

test("what sinks keeps earning what it earned afloat, and multiplies the rest", () => {
  const game = checkpoint("ready", 1);
  const start = game.money;
  run(game, 60 * 120);
  const afloat = (game.money - start) / 120;
  const [group] = readyGroups(game);
  sink(game, group);
  assert.equal(game.works.things.length, 0);
  assert.equal(game.works.multiplier, 5);
  assert.ok(Math.abs(sunkRate(game) / afloat - 1) < 0.05, `${sunkRate(game)} sunk, ${afloat} afloat`);
  assert.equal(multiplierOf(game), 5);
});

test("fishing pays the same whatever has been built", () => {
  const fish = { kind: "perch", cm: 24 };
  const price = priceOf(fish);
  const game = checkpoint("deep", 1);
  assert.ok(game.works.multiplier > 1000);
  assert.equal(priceOf(fish), price);
  const before = game.earned.fishing;
  let caught = null;
  for (let i = 0; i < 60 * 90 && !caught; i++) {
    const { rod } = game.fishing;
    const press = (rod.state === "idle" && i % 40 < 5) || rod.state === "bite" || (rod.state === "fight" && rod.tension < 0.85);
    tickGame(game, [{ id: 1, x: 200, y: 300, down: press }]);
    caught = game.events.find((event) => event.type === "caught");
  }
  assert.ok(caught, "something was caught");
  assert.equal(game.earned.fishing - before, priceOf(caught));
  assert.ok(caught.price < 40);
});

test("putting something down doesn't shove what's already there", () => {
  const game = checkpoint("chores", 1);
  const [mill] = of(game, "mill");
  const [horn] = of(game, "horn");
  const at = [mill.x, mill.y];
  const from = { x: horn.x - 30, y: horn.y - 12 };
  for (let i = 0; i <= 30; i++) tickGame(game, [{ id: 2, down: true, x: from.x + ((mill.x - from.x) * i) / 30, y: from.y + ((mill.y - from.y) * i) / 30 }]);
  tickGame(game, [{ id: 2, down: false, x: mill.x, y: mill.y }]);
  run(game, 120);
  assert.deepEqual([mill.x, mill.y], at);
  assert.ok(Math.hypot(horn.x - mill.x, horn.y - mill.y) > 75);
});

test("a save comes back the same", () => {
  const game = checkpoint("ready", 3);
  sink(game, readyGroups(game)[0]);
  game.money = 1e9;
  buy(game, "mill");
  run(game, 90);
  const { game: back } = unpack(pack(game));
  assert.equal(back.money, game.money);
  assert.equal(back.works.multiplier, game.works.multiplier);
  assert.equal(sunkRate(back), sunkRate(game));
  assert.equal(priceFor(back, "mill"), priceFor(game, "mill"));
  run(back, 300);
});
test("a save made in the middle of a lesson keeps the old lesson", () => {
  const game = checkpoint("ready", 3);
  const [hand] = of(game, "hand");
  run(game, 3, () => ({ x: hand.x - 21, y: hand.y }));
  lift(game, hand.x - 21, hand.y);
  assert.ok(game.lesson);
  const { game: back } = unpack(pack(game));
  assert.ok(find(back.works, hand.id).tape);
  run(back, 60);
});

test("selling or sinking mid-gesture leaves nothing stuck", () => {
  const game = checkpoint("ready", 1);
  const [mill] = of(game, "mill");
  run(game, 20, circle(mill));
  sink(game, readyGroups(game)[0] || game.groups[0]);
  run(game, 20, () => ({ x: 200, y: 300 }));
  lift(game, 200, 300);
  run(game, 60);
  assert.equal(Object.keys(game.pointers).length, 0);
});

test("money reads well at every size", () => {
  assert.equal(money(3.5), "$3.50");
  assert.equal(money(999999), "$999,999");
  assert.equal(money(999.9e6), "$1.00 billion");
  assert.equal(money(4.2e39), "$4.20 duodecillion");
  assert.equal(money(1e63), "$1.00 vigintillion");
});

test("a press away from the float casts there instead, but never during a nibble", () => {
  const game = createGame(5);
  tickGame(game);
  const { rod } = game.fishing;
  run(game, 4, () => ({ x: 120, y: 300 }));
  lift(game, 120, 300);
  run(game, 60);
  assert.equal(rod.state, "wait");
  for (const fish of game.fishing.fish) fish.mode = "roam";
  run(game, 4, () => ({ x: 320, y: 200 }));
  lift(game, 320, 200);
  run(game, 60);
  assert.ok(Math.hypot(rod.x - 320, rod.y - 200) < 20);
  const [fish] = game.fishing.fish;
  Object.assign(fish, { mode: "nibble", nibbles: 1, t: 30 });
  rod.fish = fish.id;
  run(game, 2, () => ({ x: 100, y: 400 }));
  assert.equal(rod.state, "wait");
  assert.equal(fish.mode, "startled");
});
test("a cast begun while the last fish is still in the air isn't lost", () => {
  const game = createGame(5);
  tickGame(game);
  const { rod, fish } = game.fishing;
  Object.assign(fish[0], { mode: "landing", fromX: 200, fromY: 550 });
  Object.assign(rod, { state: "land", t: 5, fish: fish[0].id });
  run(game, 4, () => ({ x: 150, y: 250 }));
  lift(game, 150, 250);
  for (let i = 0; i < 90 && rod.state !== "wait"; i++) tickGame(game);
  assert.ok(Math.hypot(rod.x - 150, rod.y - 250) < 20);
});

test("a works only sinks when the lamp is held, and the lamp never covers a handle", () => {
  const game = checkpoint("ready", 1);
  const [group] = readyGroups(game);
  for (const thing of game.works.things) {
    const handle = handleOf(thing);
    assert.ok(Math.hypot(handle.x - group.lamp.x, handle.y - group.lamp.y) > handle.r + 27, thing.kind);
  }
  run(game, 30, () => group.lamp);
  lift(game, group.lamp.x, group.lamp.y);
  run(game, 60);
  assert.equal(game.sunk.length, 0, "a short press changes nothing");
  assert.equal(game.push, null);
  run(game, 80, () => group.lamp);
  assert.equal(game.sunk.length, 1);
});

// Opens a lesson on a hand, plays the steps, and waits for it to end.
function lesson(game, hand, steps) {
  run(game, 3, () => ({ x: hand.x - 21, y: hand.y }));
  lift(game, hand.x - 21, hand.y);
  for (const [ticks, path, pause = 8] of steps) {
    run(game, ticks, path);
    lift(game, path(ticks - 1).x, path(ticks - 1).y);
    run(game, pause);
  }
  while (game.lesson) tickGame(game);
}
const tug = (thing, far) => (i) => ({ x: handleOf(thing).x, y: handleOf(thing).y + Math.min(far, i * 4) });

test("a cord that was only tapped still needs the player", () => {
  const game = checkpoint("ready", 1);
  const [horn] = of(game, "horn");
  const [stamp] = of(game, "stamp");
  const [a, b] = of(game, "hand");
  const press = [8, () => handleOf(stamp)];
  lesson(game, b, [press, [8, tug(horn, 0)], [60, circle(a, 12, 30)]]);
  run(game, 20);
  assert.equal(isTended(game.works, horn), false);
  assert.equal(readyGroups(game).length, 0);
  lesson(game, b, [press, [20, tug(horn, 57)], [60, circle(a, 12, 30)]]);
  run(game, 20);
  assert.equal(isTended(game.works, horn), true);
  assert.equal(readyGroups(game).length, 1);
});
test("a works without a mill earns nothing, so it isn't finished", () => {
  const game = checkpoint("ready", 1);
  game.works.things = game.works.things.filter((thing) => thing.kind !== "mill");
  assert.ok(groups(game.works).every((group) => !group.ready));
});
test("thinking between two touches doesn't end a lesson or fill the tape", () => {
  const game = checkpoint("hands", 1);
  const [mill] = of(game, "mill");
  const [stamp] = of(game, "stamp");
  const [hand] = of(game, "hand");
  lesson(game, hand, [[60, circle(mill), 110], [8, () => handleOf(stamp)]]);
  assert.equal(hand.tape.touches.length, 2);
  assert.ok(hand.tape.length < 150);
});
test("an interrupted pull sells nothing", () => {
  const game = checkpoint("chores", 1);
  const [horn] = of(game, "horn");
  horn.tray = [1, 1, 1];
  run(game, 25, tug(horn, 57));
  tickGame(game, [{ id: 1, x: horn.x, y: horn.y + 80, down: false, cancelled: true }]);
  assert.equal(horn.tray.length, 3);
});

test("tapping the next glove right after a lesson teaches that one", () => {
  const game = checkpoint("hands", 1);
  const [mill] = of(game, "mill");
  const [horn] = of(game, "horn");
  const [a, b] = of(game, "hand");
  run(game, 3, () => ({ x: a.x - 21, y: a.y }));
  lift(game, a.x - 21, a.y);
  run(game, 50, circle(mill));
  lift(game, mill.x, mill.y);
  run(game, 30);
  run(game, 3, () => ({ x: b.x - 21, y: b.y }));
  lift(game, b.x - 21, b.y);
  assert.equal(game.lesson.hand, b.id);
  assert.deepEqual(a.tape.touches.map((touch) => touch.target), [mill.id]);
  run(game, 20, tug(horn, 57));
  lift(game, horn.x, horn.y + 80);
  while (game.lesson) tickGame(game);
  assert.deepEqual(b.tape.touches.map((touch) => touch.target), [horn.id]);
});
test("sliding off the lamp calls the sinking off", () => {
  const game = checkpoint("ready", 1);
  const [{ lamp }] = readyGroups(game);
  run(game, 120, (i) => ({ x: lamp.x + (i > 20 ? 120 : 0), y: lamp.y }));
  assert.equal(game.sunk.length, 0);
});
test("a thumb on the jetty leaves the float where it is", () => {
  const game = createGame(5);
  run(game, 4, () => ({ x: 120, y: 300 }));
  lift(game, 120, 300);
  run(game, 60);
  const { rod } = game.fishing;
  const at = [rod.x, rod.y];
  for (const y of [650, 40]) (run(game, 4, () => ({ x: 190, y })), lift(game, 190, y));
  assert.equal(rod.state, "wait");
  assert.deepEqual([rod.x, rod.y], at);
});

// ---- The heap ---------------------------------------------------------------

const saved = (name) => readFileSync(new URL(`fixtures/${name}`, import.meta.url), "utf8");
for (const name of ["save-first.json", "save-milestone-1.json"]) {
  test(`${name} loads with everything in it still working`, () => {
    const before = JSON.parse(saved(name)).game;
    const { game } = unpack(saved(name));
    assert.equal(game.money, before.money);
    assert.deepEqual(game.works.things.map(({ id, kind, x, y }) => [id, kind, x, y]), before.works.things.map(({ id, kind, x, y }) => [id, kind, x, y]));
    assert.equal(game.sunk.length, before.sunk.length);
    assert.equal(sunkRate(game), before.sunk.reduce((sum, works) => sum + works.rate, 0));
    // The spare mill is swept aside, so what was finished can be told apart.
    const spare = of(game, "mill").at(-1);
    game.works.things = game.works.things.filter((thing) => thing !== spare);
    const start = game.earned.hands;
    run(game, 60 * 60);
    const rate = (game.earned.hands - start) / 60;
    assert.ok(Math.abs(rate / (before.sunk[0].rate * game.works.multiplier) - 1) < 0.1, `earns ${rate} a second`);
    assert.equal(readyGroups(game).length, 1);
    sink(game, readyGroups(game)[0]);
    assert.equal(game.sunk.length, before.sunk.length + 1);
    const { game: again } = unpack(pack(game));
    run(again, 120);
    assert.equal(again.works.multiplier, 25);
  });
}
test("fishing plays and pays to the cent as it did before the heap", async () => {
  const { simulate } = await import("../tools/harness/sim.mjs");
  const before = JSON.parse(saved("fishing.json"));
  for (const bot of ["angler", "holder"]) {
    const { results } = await simulate({ bot, runs: 2, seed: 1, quiet: true });
    results.forEach((result, i) => {
      for (const key of ["earned", "caught", "lost", "species", "minutesTo"]) assert.deepEqual(JSON.parse(JSON.stringify(result[key])), before[bot][i][key], `${bot} ${key}`);
    });
  }
});

const minnows = (n, more = {}) => Array.from({ length: n }, () => ({ ...plain(1), ...more }));
const scrubbing = (thing) => (i) => ({ x: handleOf(thing).x, y: handleOf(thing).y + Math.sin((i / 18) * Math.PI * 2) * 15 });
test("each stroke washes one minnow and sends it back to be certified", () => {
  const game = checkpoint("counter", 1);
  const [laundry] = of(game, "laundry");
  const [stamp] = of(game, "stamp");
  stamp.tray = [];
  laundry.tray = minnows(3, { stamped: true, value: 5 });
  run(game, 18 * 2 + 8, scrubbing(laundry));
  lift(game, laundry.x, laundry.y);
  run(game, 60);
  assert.equal(laundry.tray.length, 0);
  assert.deepEqual(stamp.tray, minnows(3, { washes: 1, value: 5 }));
  run(game, 3, () => handleOf(stamp));
  lift(game, stamp.x, stamp.y);
  run(game, 60);
  assert.deepEqual(laundry.tray, minnows(3, { washes: 1, stamped: true, value: 25 }));
});
test("a brush held still, or barely moved, washes nothing", () => {
  const game = checkpoint("counter", 1);
  const [laundry] = of(game, "laundry");
  run(game, 120, (i) => ({ x: handleOf(laundry).x, y: handleOf(laundry).y + Math.sin(i * 0.4) * 7 }));
  assert.equal(laundry.tray.length, 4);
});
test("minnows washed twice go on, so nothing goes round forever", () => {
  const { works } = checkpoint("counter", 1);
  const stamp = works.things.find((thing) => thing.kind === "stamp");
  assert.equal(nextFor(works, stamp, { ...plain(1), stamped: true, washes: 1 }).kind, "laundry");
  assert.notEqual(nextFor(works, stamp, { ...plain(1), stamped: true, washes: 2 })?.kind, "laundry");
});
const flick = (thing, dx, dy) => (i) => ({ x: handleOf(thing).x + (Math.max(0, i - 2) * dx) / 24, y: handleOf(thing).y + (Math.max(0, i - 2) * dy) / 24 });
test("a flick throws the tray across the pond, and farther is worth more", () => {
  const landed = (kind) => {
    const game = checkpoint("counter", 1);
    const [exporter] = of(game, "exporter");
    const [to] = of(game, kind);
    Object.assign(to, { tray: [] });
    exporter.tray = minnows(3);
    const far = Math.hypot(to.x - exporter.x, to.y - exporter.y);
    run(game, 7, flick(exporter, to.x - exporter.x, to.y - exporter.y));
    lift(game, flick(exporter, to.x - exporter.x, to.y - exporter.y)(6).x, flick(exporter, to.x - exporter.x, to.y - exporter.y)(6).y);
    run(game, 100);
    assert.equal(to.tray.length, 3, kind);
    assert.ok(Math.abs(to.tray[0].value - (1 + far / 70)) < 1e-9);
    assert.equal(to.tray[0].flown, true);
    return to.tray[0].value;
  };
  assert.ok(landed("horn") > landed("stamp"));
});
test("a slow drag on the exporter throws nothing, and a throw at open water sells there", () => {
  const game = checkpoint("counter", 1);
  const [exporter] = of(game, "exporter");
  run(game, 60, (i) => ({ x: handleOf(exporter).x + Math.min(20, i), y: handleOf(exporter).y }));
  lift(game, exporter.x + 20, exporter.y);
  assert.equal(exporter.tray.length, 4);
  of(game, "horn")[0].kind = "mill";
  const before = game.money;
  run(game, 7, flick(exporter, 0, 120));
  lift(game, flick(exporter, 0, 120)(6).x, flick(exporter, 0, 120)(6).y);
  run(game, 100);
  assert.equal(exporter.tray.length, 0);
  assert.ok(game.money > before);
});
test("holding the lid makes blank paper copies, and letting go early keeps the tray", () => {
  const game = checkpoint("counter", 1);
  const [copier] = of(game, "copier");
  const [horn] = of(game, "horn");
  copier.tray = minnows(2, { stamped: true, washes: 1, value: 25 });
  run(game, 30, () => handleOf(copier));
  lift(game, copier.x, copier.y);
  assert.equal(copier.tray.length, 2);
  run(game, 104, () => handleOf(copier));
  assert.equal(copier.tray.length, 6, "two flashes, two copies of each");
  lift(game, copier.x, copier.y);
  run(game, 120);
  assert.equal(copier.tray.length, 0);
  assert.deepEqual(horn.tray.filter((good) => good.stamped).length, 2);
  for (const good of horn.tray.filter((one) => !one.stamped)) assert.deepEqual(good, { value: 25, stamped: false, washes: 2, flown: false, copied: true });
});

// Shows a hand the rod: the grip, a cast, a wait, and a strike.
function rodLesson(game, hand) {
  run(game, 3, () => ({ x: hand.x - 21, y: hand.y }));
  lift(game, hand.x - 21, hand.y);
  run(game, 12, (i) => ({ x: ROD.x - i * 8, y: ROD.y - i * 24 }));
  lift(game, ROD.x - 88, ROD.y - 264);
  run(game, 150);
  run(game, 20, () => ({ x: 118, y: 320 }));
  lift(game, 118, 320);
  run(game, 30);
  run(game, 3, () => ({ x: hand.x - 21, y: hand.y }));
  lift(game, hand.x - 21, hand.y);
}
test("a hand shown the rod repeats the player's own cast, and the player can always take it back", () => {
  const game = checkpoint("rod", 3);
  const [hand] = of(game, "hand");
  rodLesson(game, hand);
  assert.equal(game.lesson, null);
  assert.ok(hand.tape.rod);
  const { rod } = game.fishing;
  const casts = [];
  for (let i = 0; i < 60 * 30; i++) {
    hand.spring = 20;
    tickGame(game, []);
    if (rod.by === hand.id) for (const event of game.events) if (event.type === "plop") casts.push([Math.round(rod.x), Math.round(rod.y)]);
  }
  assert.ok(casts.length > 3, `${casts.length} casts`);
  for (const at of casts) assert.deepEqual(at, [118, 316]);
  // Whatever it's in the middle of, a press on the water makes the rod the player's.
  run(game, 4, () => ({ x: 300, y: 200 }));
  assert.equal(rod.by, null);
  assert.equal(hand.fishing, false);
  lift(game, 300, 200);
  run(game, 300);
  assert.equal(rod.by, null, "the hand leaves a cast the player just made alone");
});
test("a hand can land a fish, for the same money, while the player works a handle", () => {
  const game = checkpoint("rod", 3);
  const [hand] = of(game, "hand");
  rodLesson(game, hand);
  game.money += 1000;
  const mill = buy(game, "mill");
  let caught = null;
  let milled = 0;
  for (let i = 0; i < 60 * 60 * 12 && !caught; i++) {
    hand.spring = 20;
    tickGame(game, [{ id: 1, down: true, ...circle(mill)(i) }]);
    caught = game.events.find((event) => event.type === "caught");
    milled += game.events.some((event) => event.type === "milled") ? 1 : 0;
    if (game.fishing.rod.state === "fight") assert.equal(mill.holder, "player", "a hand's fight doesn't pull the player off the crank");
  }
  assert.ok(caught?.byHand, "it caught something in the end");
  assert.equal(caught.price, priceOf(caught));
  assert.ok(milled > 10);
});
test("a hand on the rod stays up when the works that winds it sinks", () => {
  const game = checkpoint("ready", 1);
  const angler = addThing(game.works, "hand", 200, 480);
  rodLesson(game, angler);
  const [a] = of(game, "hand");
  a.tape.turns[angler.id] = 3;
  angler.owner = a.id;
  run(game, 20);
  const [group] = readyGroups(game);
  assert.equal(group.things.length, 5);
  sink(game, group);
  assert.deepEqual(game.works.things.map((thing) => thing.id), [angler.id]);
  run(game, 60);
});

test("on the fullest pond, every handle answers a press and keeps its distance", () => {
  const game = checkpoint("heap", 1);
  const { things } = game.works;
  assert.equal(things.length, 24);
  assert.ok(coverage(game) > 0.6, `${coverage(game)} of the water is covered`);
  for (const thing of things) {
    const handle = handleOf(thing);
    for (const other of things) if (other !== thing) assert.ok(Math.hypot(handle.x - handleOf(other).x, handle.y - handleOf(other).y) > handle.r + handleOf(other).r - 2, `${thing.kind} and ${other.kind}`);
    tickGame(game, [{ id: 1, x: handle.x, y: handle.y, down: true }]);
    assert.equal(thing.holder, "player", thing.kind);
    tickGame(game, [{ id: 1, x: handle.x, y: handle.y, down: false, cancelled: true }]);
  }
});
test("five-part works fall behind bigger ones by the fifth", async () => {
  const { simulate } = await import("../tools/harness/sim.mjs");
  const at = async (bot) => (await simulate({ bot, runs: 1, seed: 1, minutes: 30 })).results[0];
  const [five, heap] = [await at("five"), await at("heap")];
  assert.ok(heap.works[4].rate > five.works[4].rate * 20, `${heap.works[4].rate} against ${five.works[4].rate}`);
  assert.ok(heap.earned > five.earned * 20);
});

test("anything dragged onto the tackle box goes back for what it cost", () => {
  const game = checkpoint("rich", 1);
  game.money = 1e17;
  const before = game.money;
  while (buy(game, "copier"));
  assert.equal(game.works.things.length, 24);
  run(game, 60);
  const carry = (thing, x, y) => {
    const from = { x: thing.x - 28, y: thing.y + 24 };
    run(game, 30, (i) => ({ x: from.x + ((x - from.x) * i) / 29, y: from.y + ((y - from.y) * i) / 29 }));
    lift(game, x, y);
  };
  const thing = game.works.things[0];
  const { paid } = thing;
  const money = game.money;
  carry(thing, 340, 660);
  assert.equal(game.works.things.length, 23);
  assert.ok(Math.abs(game.money - money - paid - (sunkRate(game) * 31) / 60) < paid * 1e-6);
  // Dropped anywhere else, it floats back.
  carry(game.works.things[0], 120, 660);
  run(game, 30);
  assert.equal(game.works.things.length, 23);
  assert.ok(game.works.things[0].y <= 520);
  while (game.works.things.length) putBack(game, game.works.things[0].id);
  assert.ok(Math.abs(game.money / before - 1) < 0.01, "nothing is gained or lost by changing your mind");
});

test("showing a hand something it can't reach says so, and doesn't end the lesson", () => {
  const game = checkpoint("counter", 1);
  const [hand] = of(game, "hand");
  const [horn] = of(game, "horn");
  const [laundry] = of(game, "laundry");
  run(game, 3, () => ({ x: hand.x - 21, y: hand.y }));
  lift(game, hand.x - 21, hand.y);
  for (const far of [horn, laundry]) {
    tickGame(game, [{ id: 1, down: true, ...handleOf(far) }]);
    assert.ok(game.events.some((event) => event.type === "toofar"), far.kind);
    lift(game, far.x, far.y);
  }
  assert.ok(game.lesson);
});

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
test("all of the lit ring answers for the rod, and a hand too far from it says so", () => {
  for (const [x, y] of [[240, 575], [170, 590], [206, 625], [214, 548]]) {
    const game = checkpoint("rod", 1);
    const [near, far] = of(game, "hand");
    for (const hand of [near, far]) {
      run(game, 3, () => ({ x: hand.x - 21, y: hand.y }));
      lift(game, hand.x - 21, hand.y);
      tickGame(game, [{ id: 1, x, y, down: true }]);
      if (hand === near) assert.ok(game.lesson.rod, `${x},${y}`);
      else assert.ok(game.lesson && game.events.some((event) => event.type === "toofar"));
      lift(game, x, y);
      if (hand === near) (run(game, 60), (game.lesson = null), run(game, 5));
    }
  }
});

test("arrow keys carry a thing past its neighbours, on any pond", () => {
  for (const name of ["crowd", "heap"]) {
    const count = checkpoint(name, 1).works.things.length;
    for (let i = 0; i < count; i++) {
      const game = checkpoint(name, 1);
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

test("a hand can be dragged during its lesson, and a tap still calls the lesson off", () => {
  const game = checkpoint("rod", 1);
  const hand = of(game, "hand").find((one) => !one.tape) || of(game, "hand")[0];
  const glove = () => ({ x: hand.x - 20, y: hand.y });
  const tap = () => (run(game, 3, glove), lift(game, glove().x, glove().y));
  tap();
  assert.equal(game.lesson.hand, hand.id);
  const [start, x] = [glove(), hand.x];
  run(game, 20, (i) => ({ x: start.x, y: start.y - i * 6 }));
  lift(game, start.x, start.y - 114);
  run(game, 60);
  assert.equal(game.lesson?.hand, hand.id, "still being taught");
  assert.ok(Math.hypot(hand.x - x, hand.y - start.y) > 60, "and it moved");
  tap();
  assert.equal(game.lesson, null);
  // Onto the tackle box in the middle of a lesson: it goes back, and the lesson with it.
  tap();
  const at = glove();
  run(game, 20, (i) => ({ x: at.x + ((345 - at.x) * i) / 19, y: at.y + ((660 - at.y) * i) / 19 }));
  lift(game, 345, 660);
  assert.equal(game.lesson, null);
  assert.ok(!game.works.things.includes(hand));
});

test("putting back a hand lets go of whatever it was holding", () => {
  const game = checkpoint("heap", 1);
  const grips = () => game.works.things.find((thing) => thing.gripping);
  for (let i = 0; i < 600 && !grips(); i++) run(game, 1);
  const held = find(game.works, grips().gripping);
  putBack(game, grips().id);
  assert.equal(held.holder, null);
});
