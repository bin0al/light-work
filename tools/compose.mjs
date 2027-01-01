// Searches for the best works that fits in a few rows of the pond, by trying small
// changes and keeping what earns more. Shows what the rules really reward.
//   node tools/compose.mjs ROWS [--kinds mill,stamp,horn] [--tries 1500] [--seed 1] [--flat]
// Each row is a machine, two hands that wind each other, and another machine.
import { THINGS } from "../src/data/things.js";
import { teach } from "../src/sim/checkpoints.js";
import { random } from "../src/sim/rng.js";
import { addThing, createWorks, groups, measure, tickWorks } from "../src/sim/works.js";

const MACHINES = ["mill", "stamp", "horn", "laundry", "exporter", "copier"];
const TIME = { mill: 32, stamp: 8, horn: 20, laundry: 9, exporter: 8, copier: 50 };
const MOST = { mill: 5, laundry: 12, copier: 3 };

// Gaps alternate a little, so "nearest" is never a tie.
export const ROWS = [120, 199, 280, 359, 440, 519];
// plan: { machines: [{ kind, slot, hand, count, throwTo }] }
export function build(plan, rows, value = 1) {
  const works = createWorks(value);
  const y = (row) => ROWS[row];
  const spot = (slot) => [slot % 2 ? 340 : 60, y(Math.floor(slot / 2))];
  const machines = plan.machines.map(({ kind, slot }) => addThing(works, kind, ...spot(slot)));
  const hands = Array.from({ length: rows * 2 }, (_, i) => addThing(works, "hand", i % 2 ? 249 : 151, y(Math.floor(i / 2))));
  // Crowded things nudge each other apart, as they would on the water.
  for (let i = 0; i < 90; i++) tickWorks(works);
  const lessons = hands.map((hand, i) => {
    const jobs = plan.machines.flatMap((one, m) => (one.hand === i ? [[m, one.kind === "exporter" ? null : one.count]] : []));
    const steps = jobs.map(([m, count]) => {
      const to = plan.machines[m].throwTo;
      return [machines[m], count ?? [machines[to].x - machines[m].x, machines[to].y - machines[m].y]];
    });
    const long = steps.reduce((sum, [thing, count]) => sum + (TIME[thing.kind] * (Array.isArray(count) ? 1 : count) + 16), 0) + 62;
    return { hand, steps, long, turns: Math.max(0.5, long / 60 / 3 + 0.12) };
  });
  for (const [i, { hand, steps, turns }] of lessons.entries()) {
    const other = lessons[i ^ 1];
    teach({ works }, hand, [...steps, [other.hand, Math.max(turns, 0.6)]]);
  }
  return { works, lessons, machines, hands };
}
export function score(plan, rows, value = 1) {
  for (const one of plan.machines) {
    if (one.kind === "exporter" && plan.machines[one.throwTo]?.kind === "exporter") return -1;
  }
  const { works, hands } = build(plan, rows, value);
  if (hands.some((hand) => hand.tape.length > 236)) return -1;
  // A throw has to have happened before its path is known.
  for (const [m, one] of plan.machines.entries()) if (one.kind === "exporter") works.things[m].aim = [works.things[one.throwTo].x - works.things[m].x, works.things[one.throwTo].y - works.things[m].y];
  // Hands with nothing to do float apart and don't count. Anything else left out is a flaw.
  const whole = plan.machines.length + 2 * new Set(plan.machines.map((one) => Math.floor(one.hand / 2))).size;
  return Math.max(-0.5, ...groups(works).filter((group) => group.ready).map((group) => measure(group.things, value) * Math.min(1, group.things.length / whole) ** 6));
}

const reaches = (slot, hand, kind) => {
  const at = { x: slot % 2 ? 340 : 60, y: ROWS[Math.floor(slot / 2)] };
  const { handle } = THINGS[kind];
  return Math.hypot(at.x + handle.x - (hand % 2 ? 249 : 151), at.y + handle.y - ROWS[Math.floor(hand / 2)]) <= 121;
};
export function search(rows, kinds, tries, seed, fixed = {}) {
  const dice = { seed };
  const pick = (list) => list[Math.floor(random(dice) * list.length)];
  const fix = (one, count) => {
    const near = Array.from({ length: rows * 2 }, (_, i) => i).filter((hand) => reaches(one.slot, hand, one.kind));
    if (!near.includes(one.hand)) one.hand = pick(near);
    one.count = MOST[one.kind] ? Math.max(1, Math.min(MOST[one.kind], one.count || 2)) : 1;
    if (one.kind === "exporter" && (one.throwTo === undefined || one.throwTo >= count)) one.throwTo = Math.floor(random(dice) * count);
  };
  const size = rows * 2;
  const allowed = (plan) => Object.entries(fixed).every(([kind, most]) => plan.machines.filter((one) => one.kind === kind).length <= most);
  let best = null;
  for (let start = 0; start < 8; start++) {
    let now = null;
    for (let i = 0; i < tries / 8; i++) {
      const plan = now ? structuredClone(now.plan) : { machines: Array.from({ length: size }, (_, slot) => ({ kind: slot === 0 ? "mill" : pick(kinds), slot, count: 2 })) };
      if (now) for (let n = 0; n < 1 + Math.floor(random(dice) * 3); n++) {
        const one = pick(plan.machines);
        const roll = random(dice);
        if (roll < 0.25) one.kind = pick(kinds);
        else if (roll < 0.45) { const other = pick(plan.machines); [one.kind, other.kind, one.count, other.count] = [other.kind, one.kind, other.count, one.count]; }
        else if (roll < 0.65) one.hand = -1;
        else if (roll < 0.85) one.count += pick([-2, -1, 1, 2]);
        else one.throwTo = Math.floor(random(dice) * size);
      }
      for (const one of plan.machines) fix(one, size);
      if (!allowed(plan)) continue;
      const got = score(plan, rows);
      if (!now || got >= now.got) now = { plan, got };
    }
    if (now && (!best || now.got > best.got)) best = now;
  }
  return best;
}

if (process.argv[1]?.endsWith("compose.mjs")) {
  const args = process.argv.slice(2);
  const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
  const rows = Number(args[0] || 2);
  const kinds = option("kinds", MACHINES.join()).split(",");
  const { plan, got } = search(rows, kinds, Number(option("tries", 1500)), Number(option("seed", 1)));
  const cost = plan.machines.reduce((sum, { kind }, i) => sum + THINGS[kind].price * THINGS[kind].growth ** plan.machines.slice(0, i).filter((one) => one.kind === kind).length, 0);
  console.log(`${rows * 4} parts from ${kinds.join("+")}: $${got.toFixed(1)} a second, machines cost $${Math.round(cost)}`);
  console.log("  " + plan.machines.map((one) => `${one.kind}@${one.slot}h${one.hand}x${one.count}${one.kind === "exporter" ? `>${one.throwTo}` : ""}`).join(" "));
  if (args.includes("--json")) console.log(JSON.stringify(plan));
}
