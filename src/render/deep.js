// What a sunken contraption looks like from above: not the tin, but the light of the
// motion it's still making. Each kind has its own figure, so a works can be read from
// what it was made of even through a crowded surface.
import { THINGS } from "../data/things.js";
import { links } from "../sim/works.js";
import { COLORS, glow } from "./ink.js";

const TAU = Math.PI * 2;
// Every figure draws into the current path around 0,0, reaching about 30. t counts ticks.
const figures = {
  // A wheel, turning.
  mill(c, t) {
    c.moveTo(27, 0);
    c.arc(0, 0, 27, 0, TAU);
    for (let i = 0; i < 5; i++) {
      const angle = t * 0.045 + (i * TAU) / 5;
      c.moveTo(Math.cos(angle) * 7, Math.sin(angle) * 7);
      c.lineTo(Math.cos(angle) * 27, Math.sin(angle) * 27);
    }
  },
  // A seal coming down on a tick.
  stamp(c, t) {
    const r = 20 + 9 * Math.abs(Math.cos(t * 0.05));
    c.moveTo(r, 0);
    c.arc(0, 0, r, 0, TAU);
    c.moveTo(-9, 0);
    c.lineTo(-2, 8);
    c.lineTo(11, -8);
  },
  // A flower, opening on every sale.
  horn(c, t) {
    const open = 1 + 0.16 * Math.max(0, Math.sin(t * 0.06));
    for (let i = 0; i <= 72; i++) {
      const angle = (i / 72) * TAU;
      const r = (17 + 11 * Math.abs(Math.sin(angle * 3))) * open;
      if (i) c.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      else c.moveTo(r, 0);
    }
    c.moveTo(6, 0);
    c.arc(0, 0, 6, 0, TAU);
  },
  // Wash water, slopping.
  laundry(c, t) {
    for (const row of [-16, -5, 6, 17]) for (let x = -26; x <= 26; x += 4) {
      const y = row + Math.sin(x * 0.24 + Math.sin(t * 0.09) * 3) * 4.5;
      if (x === -26) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
  },
  // A dart on its way out.
  exporter(c, t, thing) {
    const angle = thing.aim ? Math.atan2(thing.aim[1], thing.aim[0]) : 0;
    for (let i = 0; i < 3; i++) {
      const at = ((t * 0.9 + i * 19) % 57) - 27;
      for (const side of [-1, 1]) {
        c.moveTo(Math.cos(angle) * (at + 8), Math.sin(angle) * (at + 8));
        c.lineTo(Math.cos(angle) * (at - 8) - Math.sin(angle) * 15 * side, Math.sin(angle) * (at - 8) + Math.cos(angle) * 15 * side);
      }
    }
  },
  // A sheet of glass and its light going across.
  copier(c, t) {
    c.rect(-23, -28, 46, 56);
    const x = -19 + 38 * Math.abs(((t * 0.016) % 2) - 1);
    c.moveTo(x, -23);
    c.lineTo(x, 23);
  },
};

function strokeOf(c, works, hand, t) {
  const { touches, length } = hand.tape;
  const now = t % length;
  for (const touch of touches) {
    const thing = works.things.find((one) => one.id === touch.target);
    if (!thing) continue;
    const { handle } = THINGS[thing.kind];
    for (let back = 0; back < 26; back += 2) {
      const at = now - touch.start - back;
      if (at < 0 || at >= touch.points.length) continue;
      const [x, y] = touch.points[Math.floor(at)];
      c.globalAlpha = 1 - back / 26;
      c.beginPath();
      c.arc(thing.x + handle.x + x, thing.y + handle.y + y, 5 * (1 - back / 34), 0, TAU);
      c.fill();
    }
  }
}

// An older works, folded up into a medallion: one sign for each kind of contraption in
// it, and a bead on the rim for every part.
const ORDER = ["mill", "stamp", "laundry", "exporter", "copier", "horn"];
export function paintMedallion(c, works, t, r) {
  const old = c.globalAlpha;
  const kinds = ORDER.filter((kind) => works.things.some((thing) => thing.kind === kind));
  c.save();
  glow(c, 0, 0, r * 1.7, "#3f8f7c", 0.5);
  c.fillStyle = "rgba(8,32,38,.7)";
  c.strokeStyle = COLORS.lamp;
  c.lineCap = c.lineJoin = "round";
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(0, 0, r - 3.5, 0, TAU);
  c.fill();
  c.globalAlpha = old * 0.55;
  c.stroke();
  c.globalAlpha = old;
  c.fillStyle = COLORS.lamp;
  for (let i = 0; i < works.parts; i++) {
    const angle = (i / works.parts) * TAU + t * 0.004;
    c.beginPath();
    c.arc(Math.cos(angle) * r, Math.sin(angle) * r, 1.9, 0, TAU);
    c.fill();
  }
  // One alone fills the middle. Up to four share it. More go round one in the center.
  const many = kinds.length;
  const size = [0, 0.56, 0.4, 0.37, 0.33, 0.27, 0.27][many];
  const away = many === 1 ? 0 : many < 4 ? r * 0.4 : many === 4 ? r * 0.46 : r * 0.57;
  kinds.forEach((kind, i) => {
    const middle = many > 4 && i === 0;
    const angle = -Math.PI / 2 + ((many > 4 ? i - 1 : i) / (many > 4 ? many - 1 : many)) * TAU;
    c.save();
    if (!middle) c.translate(Math.cos(angle) * away, Math.sin(angle) * away);
    c.scale((size * r) / 36, (size * r) / 36);
    c.lineWidth = 1.9 / size;
    c.beginPath();
    figures[kind](c, t + i * 40, works.things.find((thing) => thing.kind === kind));
    c.stroke();
    c.restore();
  });
  c.restore();
}

const paths = new WeakMap();
// Saves from before the paths were kept can work them out again.
const pathsOf = (works) => {
  if (!paths.has(works)) paths.set(works, works.links || links(works).map(({ from, to, flies }) => [from.id, to.id, flies]));
  return paths.get(works);
};

// Draws a whole works as light around 0,0. `strong` is 0 to 1, `near` adds the finer parts.
// `grow` keeps the figures readable when the works is drawn small.
export function paintLights(c, works, t, strong, near, grow = 1) {
  const old = c.globalAlpha;
  c.save();
  c.strokeStyle = c.fillStyle = COLORS.lamp;
  c.lineCap = c.lineJoin = "round";
  const at = (id) => works.things.find((thing) => thing.id === id);
  if (near) {
    c.globalAlpha = old * strong * 0.5;
    for (const [fromId, toId, flies] of pathsOf(works)) {
      const [from, to] = [at(fromId), at(toId)];
      if (!from || !to) continue;
      // Beads of light, for the minnows still going round.
      const long = Math.hypot(to.x - from.x, to.y - from.y);
      const lift = flies ? long * 0.22 : 0;
      for (let along = (t * (flies ? 1.6 : 0.7)) % 22; along < long; along += 22) {
        const u = along / long;
        c.beginPath();
        c.arc(from.x + (to.x - from.x) * u, from.y + (to.y - from.y) * u - Math.sin(u * Math.PI) * lift, 2.6, 0, TAU);
        c.fill();
      }
    }
  }
  for (const thing of works.things) {
    glow(c, thing.x, thing.y, 44, COLORS.lamp, 0.3 * strong);
    c.globalAlpha = old * strong;
    if (thing.kind === "hand") {
      // Hands are only the light at their fingertips, and where they sat.
      c.beginPath();
      c.arc(thing.x, thing.y, 6, 0, TAU);
      c.fill();
      if (near && thing.tape) strokeOf(c, works, thing, t);
      continue;
    }
    c.save();
    c.translate(thing.x, thing.y);
    c.scale(grow, grow);
    c.lineWidth = 4;
    c.beginPath();
    figures[thing.kind]?.(c, t + thing.id * 40, thing);
    c.stroke();
    c.restore();
  }
  c.restore();
}
