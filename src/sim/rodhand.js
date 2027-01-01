// A spare hand on the rod. It makes the player's own cast again: the same aim, the
// same patience, the same strike, whether or not there's a fish. It uses the three
// calls a finger uses, so fishing can't tell the difference.
import { aimRod, pressRod, releaseRod } from "./fishing.js";
import { find, ROD, rodInReach } from "./works.js";
import { RULES } from "../data/things.js";

const POLITE = 150; // ticks after the player's last touch before a hand picks the rod up
const PATIENT = 900; // and before it takes up a float the player left in the water

export const handOnRod = (game) => typeof game.fishing.rod.by === "number";

function drop(game) {
  const { rod } = game.fishing;
  const hand = find(game.works, rod.by);
  if (hand) hand.fishing = false;
  rod.by = null;
  rod.pressing = false;
  if (rod.next) rod.next = null;
  if (rod.state === "aim") Object.assign(rod, { state: "idle", t: 0 });
}
// The player's hand always wins, whatever is on the line.
export function takeRod(game) {
  if (handOnRod(game)) {
    drop(game);
    game.events.push({ type: "tookrod", x: ROD.x, y: ROD.y });
  }
  game.fishing.rod.by = null;
  game.fishing.rod.touched = game.tick;
}

export function learnRod(game, hand, touches, ticks) {
  for (const other of game.works.things) if (other !== hand && other.tape?.rod) other.tape = null;
  const round = (n) => Math.round(n * 10) / 10;
  hand.tape = {
    rod: true,
    length: Math.max(90, ticks),
    touches: touches.map(({ start, points }) => ({ target: "rod", start, points: points.map(([x, y]) => [round(x), round(y)]) })),
    turns: {},
    worked: {},
  };
  hand.t = 0;
  hand.asleep = false;
  hand.spring = Math.max(hand.spring, RULES.springNew);
  // It can't wait to try. A fish already on the line stays the player's.
  const { rod } = game.fishing;
  if (!["fight", "land"].includes(rod.state)) Object.assign(rod, { by: hand.id, pressing: false });
  hand.fishing = rod.by === hand.id;
  return true;
}

export function tickRodHand(game) {
  const { rod } = game.fishing;
  const hand = game.works.things.find((thing) => thing.tape?.rod);
  const able = hand && hand.spring > 0 && rodInReach(hand) && !game.lesson;
  if (handOnRod(game) && (!able || rod.by !== hand.id)) drop(game);
  if (!able) return;
  if (!handOnRod(game)) {
    const quiet = game.tick - (rod.touched ?? -PATIENT);
    const free = rod.state === "idle" ? quiet > POLITE : rod.state === "wait" && !rod.fish && quiet > PATIENT;
    if (!free || Object.values(game.pointers).some((pointer) => pointer.job === "rod")) return;
    rod.by = hand.id;
    hand.fishing = true;
    hand.t = 0;
  }
  let [x, y, pressing] = [ROD.x, ROD.y, 0];
  for (const touch of hand.tape.touches) {
    const at = hand.t - touch.start;
    if (at < 0 || at >= touch.points.length) continue;
    const point = touch.points[at];
    if (at === 0) pressRod(game, ...point);
    aimRod(game, ...point);
    if (at === touch.points.length - 1) releaseRod(game);
    [x, y, pressing] = [ROD.x + (point[0] - 200) * 0.07, ROD.y + 5, 1];
  }
  hand.hx += (x - hand.hx) * 0.3;
  hand.hy += (y - hand.hy) * 0.3;
  hand.squeeze = pressing;
  hand.t = (hand.t + 1) % hand.tape.length;
}
