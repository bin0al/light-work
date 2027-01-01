import { test } from "node:test";
import assert from "node:assert/strict";
import { money } from "../src/format.js";
import { pack, unpack } from "../src/save.js";
import { checkpoint } from "../src/sim/checkpoints.js";
import { priceOf } from "../src/sim/fishing.js";
import { buy, createGame, multiplierOf, priceFor, readyGroups, sink, sunkRate, tickGame } from "../src/sim/game.js";
import { find, groups, handleOf, isTended, keptShare, tapeAt } from "../src/sim/works.js";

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
