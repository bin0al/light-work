// Milestone 3: the chores of automating, automated. Everything goes through pointers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { THINGS } from "../src/data/things.js";
import { pack, unpack } from "../src/save.js";
import { checkpoint, teach } from "../src/sim/checkpoints.js";
import { preview, setPrice, tickLampHands } from "../src/sim/crew.js";
import { layOut } from "../src/sim/room.js";
import { priceFor, putBack, readyGroups, sink, sunkRate, tickGame } from "../src/sim/game.js";
import { addThing, find, handleOf, inReach, isTended, keptShare, links, measure } from "../src/sim/works.js";

const press = (game, { x, y }, down = true) => tickGame(game, [{ id: 1, x, y, down }]);
const rest = (game, ticks) => {
  const seen = [];
  for (let i = 0; i < ticks; i++) (tickGame(game), seen.push(...game.events));
  return seen;
};
const of = (game, kind) => game.works.things.filter((thing) => thing.kind === kind);
function carry(game, tool, to) {
  const from = handleOf(tool);
  for (let i = 0; i <= 24; i++) press(game, { x: from.x + ((to.x - from.x) * Math.min(20, i)) / 20, y: from.y + ((to.y - from.y) * Math.min(20, i)) / 20 });
  press(game, to, false);
  return [...game.events];
}
const swing = (game, school, turns = 1) => {
  const { x, y } = handleOf(school);
  for (let i = 0; i < turns * 13 + 9; i++) press(game, { x: x + Math.sin((i / 26) * Math.PI * 2) * 15, y });
  press(game, { x, y }, false);
};
const wind = (game, hand, turns) => {
  const { x, y } = handleOf(hand);
  for (let i = 0; i <= turns * 34; i++) press(game, { x: x + Math.cos((i / 34) * Math.PI * 2) * 12, y: y + Math.sin((i / 34) * Math.PI * 2) * 12 });
  press(game, { x, y }, false);
};
const tapGlove = (game, hand) => {
  for (let i = 0; i < 3; i++) press(game, { x: hand.x - 21, y: hand.y });
  press(game, { x: hand.x - 21, y: hand.y }, false);
};
const endLesson = (game) => {
  while (game.lesson) tickGame(game);
};
// A yard with its blank hands kept for the test, and a spare works that's only one works' worth of water.
const yard = () => {
  const game = checkpoint("yard", 1);
  game.money = 1e9;
  return game;
};

test("pulling the drawer buys the last works that sank, piece by piece, for what it says", () => {
  const game = yard();
  sink(game, readyGroups(game)[0]);
  const [box] = of(game, "box");
  const old = [...game.sunk.at(-1).things].sort((a, b) => a.id - b.id);
  const before = game.works.things.length;
  for (const { kind } of old) {
    const money = game.money;
    const [bought] = carry(game, box, { x: 210, y: 260 }).filter((event) => event.type === "bought");
    assert.equal(bought.kind, kind);
    assert.ok(Math.abs(money - game.money - find(game.works, bought.id).paid) < sunkRate(game) * 2 + 1);
  }
  assert.equal(game.works.things.length, before + old.length);
  // Laid out as they were.
  const made = game.works.things.slice(before);
  for (const i of [1, 2, 3, 4]) assert.ok(Math.hypot(made[i].x - made[0].x - (old[i].x - old[0].x), made[i].y - made[0].y - (old[i].y - old[0].y)) < 1);
});
test("a drawer that barely moves, or that nobody can afford, buys nothing", () => {
  const game = yard();
  const [box] = of(game, "box");
  const count = game.works.things.length;
  carry(game, box, { x: box.x + 20, y: box.y });
  assert.equal(game.works.things.length, count);
  game.money = 1;
  const events = carry(game, box, { x: 210, y: 300 });
  assert.match(events.find((event) => event.type === "refused").why, /short/);
  assert.equal(game.works.things.length, count);
  // Interrupted by the phone.
  game.money = 1e9;
  const { x, y } = handleOf(box);
  for (let i = 0; i < 20; i++) press(game, { x: x + i * 5, y: y - i * 5 });
  tickGame(game, [{ id: 1, x: 200, y: 300, down: false, cancelled: true }]);
  assert.equal(game.works.things.length, count);
});
test("a hand shown the drawer goes on buying with nobody touching the screen", () => {
  const game = yard();
  sink(game, readyGroups(game)[0]);
  const [box] = of(game, "box");
  const [hand] = of(game, "hand");
  Object.assign(hand, { x: 150, y: 400 });
  tapGlove(game, hand);
  carry(game, box, { x: 210, y: 240 });
  endLesson(game);
  hand.spring = 24;
  const bought = rest(game, 60 * 12).filter((event) => event.type === "bought");
  assert.ok(bought.length >= 3, `${bought.length} bought`);
});

test("a swing of the bell gives a blank hand a lesson the player gave, and it works by itself", () => {
  const game = yard();
  sink(game, readyGroups(game)[0]);
  const [box] = of(game, "box");
  const [school] = of(game, "school");
  const blank = of(game, "hand");
  const old = game.sunk.at(-1).things;
  for (let i = 0; i < 5; i++) carry(game, box, { x: 210, y: 240 });
  rest(game, 60);
  swing(game, school, 4);
  rest(game, 5);
  const taught = of(game, "hand").filter((hand) => !blank.includes(hand));
  assert.equal(taught.length, 2);
  for (const hand of taught) {
    const { tape } = old.find((thing) => thing.id === hand.was);
    assert.deepEqual(hand.tape.touches.map((touch) => touch.points), tape.touches.map((touch) => touch.points), "the same strokes");
  }
  const events = rest(game, 60 * 20);
  assert.ok(events.some((event) => event.type === "milled" && event.who === taught[0].id));
  assert.ok(readyGroups(game).some((group) => group.things.includes(taught[0])), "and the works needs nobody");
});
test("a hand shown the bell teaches another hand, which then works a handle", () => {
  const game = checkpoint("hands", 1);
  const [mill] = of(game, "mill");
  const [first, teacher] = of(game, "hand");
  // The player gives one lesson: turn the mill.
  Object.assign(first, { x: 190, y: 300 });
  tapGlove(game, first);
  const at = handleOf(mill);
  for (let i = 0; i < 100; i++) press(game, { x: at.x + Math.cos(i / 5.4) * 20, y: at.y + Math.sin(i / 5.4) * 20 });
  press(game, at, false);
  endLesson(game);
  // The same things again, further down.
  const school = addThing(game.works, "school", 340, 480);
  Object.assign(teacher, { x: 260, y: 440 });
  const other = addThing(game.works, "mill", 60, 420);
  const pupil = addThing(game.works, "hand", 60 + first.x - mill.x, 420 + first.y - mill.y);
  rest(game, 60);
  tapGlove(game, teacher);
  swing(game, school, 1);
  endLesson(game);
  // That swing taught the pupil already. Blank again, it's the hand's turn.
  Object.assign(pupil, { tape: null });
  other.owner = null;
  const events = rest(game, 60 * 14);
  assert.equal(events.find((event) => event.type === "schooled").who, teacher.id);
  assert.deepEqual(pupil.tape.touches[0].points, first.tape.touches[0].points);
  assert.ok(events.some((event) => event.type === "milled" && event.id === other.id && event.who === pupil.id));
});

test("one drag copies a whole works, for what the parts cost, with the same strokes", () => {
  const game = yard();
  const ready = readyGroups(game)[0];
  const price = setPrice(game, ready.things.toSorted((a, b) => a.id - b.id));
  const [ditto] = of(game, "ditto");
  const rate = measure(ready.things, game.works.multiplier);
  const before = { money: game.money, count: game.works.things.length };
  const mill = ready.things.find((thing) => thing.kind === "mill");
  for (let i = 0; i < 20; i++) press(game, { x: handleOf(ditto).x + ((mill.x - 20 - handleOf(ditto).x) * i) / 19, y: handleOf(ditto).y + ((mill.y - handleOf(ditto).y) * i) / 19 });
  assert.equal(preview(game, ditto).price, price, "the price is shown before letting go");
  press(game, { x: mill.x - 20, y: mill.y }, false);
  assert.ok(Math.abs(before.money - game.money - price) < 100, `paid ${before.money - game.money}, not ${price}`);
  const copies = game.works.things.slice(before.count);
  assert.equal(copies.length, ready.things.length);
  copies.forEach((copy, i) => {
    const original = ready.things.toSorted((a, b) => a.id - b.id)[i];
    assert.equal(copy.kind, original.kind);
    assert.equal(copy.paid, priceFor(game, copy.kind, copies.slice(0, i).filter((one) => one.kind === copy.kind).length));
    if (copy.tape) assert.deepEqual(copy.tape.touches.map((touch) => touch.points), original.tape.touches.map((touch) => touch.points));
  });
  rest(game, 60 * 60);
  for (const copy of copies) assert.ok(isTended(game.works, copy), copy.kind);
  for (const hand of copies.filter((copy) => copy.kind === "hand")) assert.ok(keptShare(game.works, hand) >= 1 && hand.spring > 5);
  assert.ok(Math.abs(measure(copies, game.works.multiplier) / rate - 1) < 0.1, "and it earns the same");
});
test("the largest works is copied whole, and a full pond says there's no room", () => {
  const game = checkpoint("heap", 1);
  game.works.things = game.works.things.filter((thing) => thing.kind !== "laundry");
  const ditto = addThing(game.works, "ditto", 60, 480);
  game.money = 1e40;
  const count = game.works.things.length;
  const mill = of(game, "mill")[0];
  const events = carry(game, ditto, { x: mill.x - 20, y: mill.y });
  assert.equal(events.find((event) => event.type === "refused").why, "only 2 more will float");
  assert.equal(game.works.things.length, count);
  assert.ok(ditto.pattern.length > 12, `${ditto.pattern.length} parts remembered`);
});

// A finished works, and two hands that keep each other wound, one of which holds lamps.
function keeper() {
  const game = checkpoint("ready", 1);
  const b = addThing(game.works, "hand", 200, 440);
  const a = addThing(game.works, "hand", 120, 450);
  rest(game, 30);
  const { lamp } = readyGroups(game)[0];
  teach(game, a, [[b, 2]]);
  teach(game, b, [["lamp", [lamp.x - b.x, lamp.y - b.y]], [a, 2]]);
  return { game, a, b };
}
test("a hand holding a lamp sinks a finished works, after leaving it up a while, and stays up itself", () => {
  const { game, a, b } = keeper();
  assert.equal(rest(game, 60 * 45).some((event) => event.type === "sank"), false, "there's time to enjoy it");
  const sank = rest(game, 60 * 90).find((event) => event.type === "sank");
  assert.equal(sank.by, b.id);
  assert.equal(sank.parts, 5);
  assert.deepEqual(game.works.things, [b, a].sort((x, y) => x.id - y.id));
});
test("a hand can be shown a lamp by holding one", () => {
  const game = checkpoint("ready", 1);
  const hand = addThing(game.works, "hand", 200, 440);
  rest(game, 30);
  tapGlove(game, hand);
  const { lamp } = readyGroups(game)[0];
  for (let i = 0; i < 60; i++) press(game, lamp);
  press(game, lamp, false);
  endLesson(game);
  assert.equal(game.sunk.length, 1, "showing it sinks that one");
  assert.equal(hand.tape.touches[0].target, "lamp");
  assert.equal(hand.tape.up, true);
});
test("the player can stop a hand from sinking something, by tapping the lamp, touching a handle or teaching", () => {
  const until = (game) => {
    while (!game.push?.by) tickGame(game);
  };
  const kept = keeper();
  until(kept.game);
  const { lamp } = readyGroups(kept.game)[0];
  for (let i = 0; i < 4; i++) press(kept.game, lamp);
  press(kept.game, lamp, false);
  rest(kept.game, 60 * 240);
  assert.equal(kept.game.sunk.length, 0, "a tapped lamp stays up");
  const { game: back } = unpack(pack(kept.game));
  rest(back, 60 * 240);
  assert.equal(back.sunk.length, 0, "even after a reload");
  for (let i = 0; i < 4; i++) press(back, readyGroups(back)[0].lamp);
  press(back, lamp, false);
  rest(back, 60 * 60);
  assert.equal(back.sunk.length, 1, "until it's tapped again");

  const held = keeper();
  until(held.game);
  const [stamp] = of(held.game, "stamp");
  for (let i = 0; i < 60 * 20; i++) press(held.game, handleOf(stamp));
  assert.equal(held.game.sunk.length, 0, "never under the player's finger");

  const taught = keeper();
  const blank = addThing(taught.game.works, "hand", 330, 480);
  until(taught.game);
  tapGlove(taught.game, blank);
  rest(taught.game, 60 * 20);
  assert.equal(taught.game.sunk.length, 0, "never during a lesson");
});
test("nothing unfinished is ever sunk by a hand", () => {
  const { game } = keeper();
  rest(game, 60 * 60);
  of(game, "horn")[0].owner = null;
  rest(game, 60 * 120);
  assert.equal(game.sunk.length, 0);
  // Half of an order is not a finished works, even if that half looks after itself.
  const order = yard();
  const [box] = of(order, "box");
  const [group] = readyGroups(order);
  box.lap = { parts: [{ id: 1, kind: "mill", x: 60, y: 130 }], next: 0, set: 999 };
  group.things[0].set = 999;
  rest(order, 20);
  assert.equal(readyGroups(order).length, 0);
});
test("whatever works the pond stays up, and nothing that depends on it can sink", () => {
  const { game, a } = keeper();
  const [mill] = of(game, "mill");
  a.tape = { ...a.tape, up: true, turns: { ...a.tape.turns, [mill.id]: 4 } };
  Object.assign(a, { x: 130, y: 320 });
  mill.owner = a.id;
  rest(game, 20);
  assert.equal(readyGroups(game).length, 0);
});

for (const name of ["save-milestone-2-heap.json", "save-milestone-2-rod.json"]) test(`${name} loads with everything in it still working`, () => {
  const text = readFileSync(new URL(`fixtures/${name}`, import.meta.url), "utf8");
  const { game: before, expect } = JSON.parse(text);
  const { game } = unpack(text);
  assert.equal(game.money, before.money);
  assert.equal(sunkRate(game), expect.sunk);
  assert.deepEqual(game.works.things.map(({ id, kind, x, y }) => [id, kind, x, y]), before.works.things.map(({ id, kind, x, y }) => [id, kind, x, y]));
  rest(game, 60 * 30);
  const [group] = readyGroups(game);
  assert.equal(group.things.length, expect.parts);
  const rate = measure(group.things, game.works.multiplier);
  assert.ok(Math.abs(rate / expect.rate - 1) < 0.1, `earns ${rate}, not ${expect.rate}`);
  assert.equal(game.works.things.some((thing) => thing.tape?.rod), expect.rod);
  // And the new things work on top of it.
  sink(game, group);
  game.money = 1e40;
  game.works.things.length = 0;
  const box = addThing(game.works, "box", 60, 480);
  if (expect.parts < 20) assert.ok(carry(game, box, { x: 200, y: 300 }).some((event) => event.type === "bought"));
  assert.ok(putBack(game, box.id));
});

test("a blank hand put down beside the right kind of thing learns it, and until then the bell says what's missing", () => {
  const game = checkpoint("hands", 1);
  const [mill] = of(game, "mill");
  const [first, other] = of(game, "hand");
  game.works.things = game.works.things.filter((thing) => thing !== other);
  Object.assign(first, { x: 190, y: 300 });
  tapGlove(game, first);
  const at = handleOf(mill);
  for (let i = 0; i < 100; i++) press(game, { x: at.x + Math.cos(i / 5.4) * 20, y: at.y + Math.sin(i / 5.4) * 20 });
  press(game, at, false);
  endLesson(game);
  const school = addThing(game.works, "school", 340, 480);
  const pupil = addThing(game.works, "hand", 200, 460);
  rest(game, 60);
  swing(game, school, 1);
  assert.equal(pupil.tape, null);
  assert.equal(school.note, "no idle Minnow Mill in reach");
  // On the other side of it from where the first hand sat.
  const spare = addThing(game.works, "mill", 285, 400);
  rest(game, 60);
  swing(game, school, 1);
  assert.ok(pupil.tape);
  wind(game, pupil, 3);
  assert.ok(rest(game, 60 * 10).some((event) => event.type === "milled" && event.id === spare.id && event.who === pupil.id));
});

test("the bell teaches a hand to work something the drawer bought", () => {
  const game = yard();
  const [box] = of(game, "box");
  const [school] = of(game, "school");
  const loose = of(game, "hand").filter((hand) => !hand.tape);
  const [bought] = carry(game, box, { x: 230, y: 400 }).filter((event) => event.type === "bought");
  const mill = find(game.works, bought.id);
  rest(game, 90);
  // Show one hand the crank. The other is put down beside another mill from the drawer.
  game.works.things = game.works.things.filter((thing) => thing !== box);
  const [first, pupil] = loose;
  Object.assign(first, { x: mill.x + 70, y: mill.y + 30 });
  tapGlove(game, first);
  const at = handleOf(mill);
  for (let i = 0; i < 100; i++) press(game, { x: at.x + Math.cos(i / 5.4) * 20, y: at.y + Math.sin(i / 5.4) * 20 });
  press(game, at, false);
  endLesson(game);
  assert.ok(first.tape);
  const spare = Object.assign(addThing(game.works, "mill", 300, 330), { was: mill.was, set: 999 });
  Object.assign(pupil, { x: 310, y: 400 });
  swing(game, school, 1);
  assert.ok(pupil.tape, school.note);
  assert.equal(spare.owner, pupil.id);
});

test("a copy leaves the minnows around it on their way, when there's room to", () => {
  for (const at of ["yard", "sunk"]) {
    const game = checkpoint(at, 1);
    game.money = 1e9;
    for (let i = 0; i < 2; i++) {
      const ditto = of(game, "ditto")[0] || addThing(game.works, "ditto", 340, 440);
      const target = of(game, "stamp")[0] || addThing(game.works, "stamp", 100, 200);
      const before = links(game.works).map(({ from, to }) => `${from.id}>${to.id}`);
      if (game.works.things.length > 14) break;
      assert.ok(carry(game, ditto, target).some((event) => event.type === "dittoed"), ditto.note);
      rest(game, 120);
      const after = links(game.works).map(({ from, to }) => `${from.id}>${to.id}`);
      for (const path of before) assert.ok(after.includes(path), `${at}: ${path} still goes there`);
    }
  }
});

test("with part of an order here, the bell never says something's missing that isn't", () => {
  const game = yard();
  const [box] = of(game, "box");
  const [school] = of(game, "school");
  for (let i = 0; i < 4; i++) carry(game, box, { x: 130, y: 400 });
  rest(game, 90);
  swing(game, school, 1);
  const said = /no idle (.*) in reach/.exec(school.note)?.[1];
  const near = (hand) => game.works.things.filter((thing) => thing !== hand && !find(game.works, thing.owner)?.tape && inReach(hand, thing)).map((thing) => THINGS[thing.kind].name);
  const pupil = of(game, "hand").find((hand) => hand.was);
  assert.ok(pupil.tape || (said && !near(pupil).includes(said)), school.note);
});

test("the last piece of an order can come from the shop, and the bell still teaches the set", () => {
  const game = yard();
  sink(game, readyGroups(game)[0]);
  game.works.things = game.works.things.filter((thing) => thing.kind !== "hand");
  const [box] = of(game, "box");
  const [school] = of(game, "school");
  for (let i = 0; i < 4; i++) carry(game, box, { x: 210, y: 240 });
  rest(game, 60);
  const last = game.sunk.at(-1).things.toSorted((a, b) => a.id - b.id)[4];
  const place = box.lap.parts[4];
  assert.equal(last.kind, "hand");
  assert.ok(putBack(game, box.id));
  addThing(game.works, "hand", place.x, place.y);
  rest(game, 60);
  swing(game, school, 4);
  assert.ok(of(game, "hand").every((hand) => hand.tape), school.note);
  rest(game, 60 * 10);
  assert.ok(readyGroups(game).length, "and it all runs by itself");
});

test("a full pond says how much more will float", () => {
  const game = yard();
  for (let i = 0; game.works.things.length < 21; i++) addThing(game.works, "stamp", 60 + (i % 4) * 90, 140 + Math.floor(i / 4) * 90);
  const [box] = of(game, "box");
  carry(game, box, { x: 210, y: 240 });
  assert.equal(box.note, "only 3 more will float");
});

test("however often a works is repeated, the next copy costs about two minutes of what has sunk", () => {
  const game = yard();
  const first = readyGroups(game)[0];
  const parts = structuredClone(first.things);
  sink(game, first);
  const fresh = priceFor(game, "mill", 0);
  for (let n = 0; n < 15; n++) {
    game.works.things.push(...structuredClone(parts).map((part) => ({ ...part, set: 999 })));
    rest(game, 10);
    sink(game, readyGroups(game)[0]);
  }
  const wait = setPrice(game, parts) / sunkRate(game);
  assert.ok(wait > 100 && wait < 140, `${wait} seconds`);
  assert.ok(priceFor(game, "mill", 0) > fresh * 1000, "and it does get dearer");
  // One the player put together by hand still costs the full step.
  const before = priceFor(game, "mill", 0);
  game.works.things.push(...structuredClone(parts));
  rest(game, 10);
  sink(game, readyGroups(game)[0]);
  assert.ok(priceFor(game, "mill", 0) / before > 10);
});

test("a hand goes to the lamp that has waited longest, not the nearest", () => {
  const game = checkpoint("crew", 1);
  rest(game, 20);
  const keeper = of(game, "hand").find((hand) => hand.tape?.touches.some((touch) => touch.target === "lamp"));
  const [x, y] = keeper.tape.touches.find((touch) => touch.target === "lamp").at;
  const lamp = (dx, since, key) => ({ key, ready: true, since, things: [], lamp: { x: keeper.x + x + dx, y: keeper.y + y } });
  game.groups = [lamp(0, game.tick, "near"), lamp(40, game.tick - 5000, "waiting")];
  tickLampHands(game);
  assert.equal(keeper.lamp.key, "waiting");
});

test("a pond that has sunk thousands of works still counts", () => {
  const game = yard();
  for (let i = 0; i < 3000; i++) game.sunk.push({ ...game.sunk[0], things: [], parts: 24, t: 0 });
  game.money = 1e299;
  sink(game, readyGroups(game)[0]);
  rest(game, 300);
  assert.ok(Number.isFinite(game.money) && Number.isFinite(sunkRate(game)) && Number.isFinite(priceFor(game, "copier")));
  assert.ok(Number.isFinite(unpack(pack(game)).game.money));
});

test("the pen copies the hand along with what it works, wherever each of them came from", () => {
  const game = yard();
  sink(game, readyGroups(game)[0]);
  const [box] = of(game, "box");
  const [ditto] = of(game, "ditto");
  const [first, other] = of(game, "hand");
  Object.assign(other, { x: 340, y: 330 });
  const [bought] = carry(game, box, { x: 150, y: 330 }).filter((event) => event.type === "bought");
  const mill = find(game.works, bought.id);
  rest(game, 90);
  Object.assign(first, { x: mill.x + 75, y: mill.y + 50 });
  tapGlove(game, first);
  const at = handleOf(mill);
  for (let i = 0; i < 100; i++) press(game, { x: at.x + Math.cos(i / 5.4) * 20, y: at.y + Math.sin(i / 5.4) * 20 });
  press(game, at, false);
  endLesson(game);
  const [copied] = carry(game, ditto, mill).filter((event) => event.type === "dittoed");
  assert.equal(copied?.parts, 2, ditto.note);
  assert.equal(of(game, "hand").filter((hand) => hand.tape).length, 2, "lesson and all");
});

test("letting the pen go over bare water copies nothing, even after it has copied something", () => {
  const game = yard();
  const [ditto] = of(game, "ditto");
  const [hand] = of(game, "hand").filter((one) => !one.tape);
  assert.ok(carry(game, ditto, hand).some((event) => event.type === "dittoed"));
  rest(game, 60);
  const count = game.works.things.length;
  carry(game, ditto, { x: 60, y: 130 });
  assert.equal(game.works.things.length, count);
  assert.equal(ditto.note, "nothing there to copy");
});

test("tapping the middle of a blank hand's glove teaches that hand, even where it lies over a crank or a key", () => {
  for (const [kind, gap] of [["mill", 66], ["hand", 54]]) {
    const game = checkpoint("hands", 1);
    game.works.things = [];
    const other = addThing(game.works, kind, 150, 300);
    const hand = addThing(game.works, "hand", 150 + gap, 300);
    const glove = { x: hand.x - 20, y: hand.y };
    const handle = handleOf(other);
    assert.ok(Math.hypot(handle.x - glove.x, handle.y - glove.y) <= handle.r + 4, "it does lie over it");
    for (let i = 0; i < 3; i++) press(game, glove);
    press(game, glove, false);
    assert.equal(game.lesson?.hand, hand.id, kind);
    // Now that it's watching, the handle answers all the way to its edge, and is what gets recorded.
    press(game, glove);
    assert.equal(other.holder, "player", kind);
    press(game, glove, false);
    assert.equal(game.lesson?.hand, hand.id, kind);
  }
});

test("whether there's room doesn't depend on where the drawer is pulled, or on having looked before", () => {
  let [fits, full] = [0, 0];
  for (const extra of [0, 3, 5, 7, 9]) {
    const game = yard();
    const [box] = of(game, "box");
    for (let i = 0; i < extra; i++) addThing(game.works, "stamp", 60 + (i % 4) * 95, 130 + Math.floor(i / 4) * 300);
    rest(game, 120);
    const answers = new Set();
    const parts = game.sunk[0].things;
    for (let x = 50; x <= 350; x += 50) for (let y = 125; y <= 515; y += 65) answers.add(Boolean(layOut(game.works, parts, { x, y })));
    assert.equal(answers.size, 1, `${extra} more things`);
    const [room] = answers;
    room ? fits++ : full++;
    // Dragged all over the pond with the ghost looking the whole way, it still says the same.
    const from = handleOf(box);
    press(game, from);
    for (let i = 0; i < 60; i++) {
      press(game, { x: 60 + i * 4.5, y: 130 + ((i * 37) % 380) });
      const plan = preview(game, box);
      if (plan) assert.equal(plan.why !== "no gap big enough", room);
    }
  }
  assert.ok(fits && full, `${fits} with room, ${full} without`);
});

test("a pond run by hands goes on buying, teaching and sinking after a reload", () => {
  const { game } = unpack(readFileSync(new URL("fixtures/save-milestone-3-crew.json", import.meta.url), "utf8"));
  const sunk = game.sunk.length;
  const events = rest(game, 60 * 60 * 6);
  assert.ok(events.some((event) => event.type === "pulled" && event.who !== "player"));
  assert.ok(events.some((event) => event.type === "schooled" && event.who !== "player"));
  assert.ok(game.sunk.length >= sunk + 2, `${sunk} -> ${game.sunk.length}`);
});
