// Draws one frame. Reads the game, never changes it. Effects are fed by game.events.
import { FISH } from "../data/fish.js";
import { RULES, THINGS } from "../data/things.js";
import { money } from "../format.js";
import { HOME, lengthOf, tipOf } from "../sim/fishing.js";
import { lampHand, partPrice, preview, setPrice } from "../sim/crew.js";
import { PUSH, readyGroups } from "../sim/game.js";
import { handOnRod } from "../sim/rodhand.js";
import { find, handleOf, inReach, isTended, landingOf, links, plain, ROD, rodInReach } from "../sim/works.js";
import { box, circle, COLORS, ellipse, glow, INK, line, mix, poly, shape, shine, text } from "./ink.js";
import { paintLights, paintMedallion } from "./deep.js";
import { fishFromAbove, fishFromSide } from "./fish.js";
import { arm, drawThing, ghost, knob, minnow, pen, sunkenPicture } from "./things.js";

const WIDTH = 400;
const HEIGHT = 720;
const TAU = Math.PI * 2;
const wobble = (i) => Math.sin(i * 12.9898) * 43758.5453 % 1;

export function createView(canvas) {
  return { canvas, c: canvas.getContext("2d"), scale: 1, x: 0, y: 0, tick: 0, rings: [], drops: [], pops: [], notes: [], card: null, shake: 0, flash: 0, backdrop: null, catLook: 0, busy: 0, purr: 0, line: [], cursor: null, landings: [], chalk: [] };
}

export function resize(view) {
  const { canvas } = view;
  const ratio = Math.min(devicePixelRatio || 1, view.sharp || 2);
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  view.scale = Math.min(w / WIDTH, h / HEIGHT);
  view.x = (w - WIDTH * view.scale) / 2;
  view.y = (h - HEIGHT * view.scale) / 2;
  view.ratio = ratio;
  view.left = -view.x / view.scale;
  view.top = -view.y / view.scale;
  view.right = WIDTH - view.left;
  view.bottom = HEIGHT - view.top;
  view.backdrop = paintBackdrop(view);
}
export const toWorld = (view, x, y) => ({ x: (x - view.x) / view.scale, y: (y - view.y) / view.scale });
const frame = (view, c) => c.setTransform(view.scale * view.ratio, 0, 0, view.scale * view.ratio, view.x * view.ratio, view.y * view.ratio);

// ---- The pond itself, painted once per size ---------------------------------

function paintBackdrop(view) {
  const make = () => {
    const canvas = document.createElement("canvas");
    canvas.width = view.canvas.width;
    canvas.height = view.canvas.height;
    const c = canvas.getContext("2d");
    frame(view, c);
    return [canvas, c];
  };
  const { left, top, right, bottom } = view;
  const [water, w] = make();
  const g = w.createRadialGradient(200, 340, 30, 200, 340, 430);
  g.addColorStop(0, "#0c2a32");
  g.addColorStop(0.55, "#12383f");
  g.addColorStop(1, "#1b4d53");
  w.fillStyle = g;
  w.fillRect(left, top, right - left, bottom - top);

  const [shore, s] = make();
  const edge = (i, size) => Math.sin(i * 0.031) * size + Math.sin(i * 0.083 + 2) * size * 0.45;
  const bank = (color, inset, ink) => {
    shape(s, color, (c) => {
      c.moveTo(left - 20, top - 20);
      c.lineTo(right + 20, top - 20);
      c.lineTo(right + 20, 74 - inset);
      for (let x = right + 20; x >= left - 20; x -= 10) c.lineTo(x, 70 - inset + edge(x, 7));
      c.closePath();
    }, ink);
    for (const side of [-1, 1]) {
      const from = side < 0 ? left - 20 : right + 20;
      const at = side < 0 ? -10 + inset * 0.4 : 410 - inset * 0.4;
      if ((side < 0 && left > -12) || (side > 0 && right < 412)) continue;
      shape(s, color, (c) => {
        c.moveTo(from, top - 20);
        for (let y = top - 20; y <= bottom + 20; y += 10) c.lineTo(at - side * edge(y + side * 70, 8) * 0.9 - side * Math.max(0, 110 - y) * 0.25, y);
        c.lineTo(from, bottom + 20);
        c.closePath();
      }, ink);
    }
  };
  bank("#2c6a62", -7, 0);
  bank("#1d3a31", 0, 2.6);
  bank("#244a3b", 13, 0);
  // Reeds, seen from above: little bursts of blades.
  const tuft = (x, y, size, tone) => {
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * TAU + wobble(x + i) * 0.7;
      const long = size * (0.7 + Math.abs(wobble(y + i * 3)) * 0.6);
      line(s, INK, 4.6, (c) => (c.moveTo(x, y), c.quadraticCurveTo(x + Math.cos(angle) * long * 0.6, y + Math.sin(angle) * long * 0.6 - 3, x + Math.cos(angle + 0.25) * long, y + Math.sin(angle + 0.25) * long)));
      line(s, tone, 2.4, (c) => (c.moveTo(x, y), c.quadraticCurveTo(x + Math.cos(angle) * long * 0.6, y + Math.sin(angle) * long * 0.6 - 3, x + Math.cos(angle + 0.25) * long, y + Math.sin(angle + 0.25) * long)));
    }
  };
  for (let x = Math.floor(left / 46) * 46; x < right + 40; x += 46) tuft(x + wobble(x) * 16, 62 + edge(x, 7) + wobble(x + 9) * 9, 17 + Math.abs(wobble(x + 4)) * 9, x % 92 ? "#3a6f52" : "#2f5d46");
  for (const side of [-1, 1]) for (let y = 120; y < bottom; y += 58) {
    const x = side < 0 ? -16 : 416;
    if (x > left && x < right) tuft(x - side * edge(y + side * 70, 8) * 0.9, y + wobble(y) * 20, 18, "#2f5d46");
  }
  // Dry land, where a wide window shows any.
  for (let y = top; y < bottom; y += 64) for (let x = left + 20; x < right; x += 78) {
    const [px, py] = [x + wobble(x + y * 3) * 30, y + wobble(y - x) * 26];
    if (px < -62 || px > 462) tuft(px, py, 9 + Math.abs(wobble(px)) * 9, Math.abs(wobble(py)) > 0.5 ? "#2f5d46" : "#2a5441");
  }
  // Lily pads in the corners, where nobody casts.
  const pad = (x, y, r, turn, flower) => {
    shape(s, "rgba(2,12,16,.3)", ellipse(x + 4, y + 7, r, r * 0.92), 0);
    shape(s, "#3a6f52", (c) => (c.moveTo(x, y), c.arc(x, y, r, turn, turn + 5.7), c.closePath()));
    for (let i = 1; i < 6; i++) line(s, "rgba(7,26,32,.28)", 1.4, (c) => (c.moveTo(x, y), c.lineTo(x + Math.cos(turn + i * 0.95) * r * 0.8, y + Math.sin(turn + i * 0.95) * r * 0.8)));
    if (flower) {
      for (let i = 0; i < 7; i++) shape(s, "#e9c9c0", ellipse(x + Math.cos(i * 0.9) * 6, y + Math.sin(i * 0.9) * 6, 6, 3, i * 0.9), 1.3);
      shape(s, COLORS.cream, circle(x, y, 3.5), 1.2);
    }
  };
  pad(22, 640, 21, 0.4, true);
  pad(60, 660, 14, 2.2);
  pad(20, 680, 12, 4);
  pad(382, 636, 19, 2.8);
  pad(350, 658, 13, 5.2);
  pad(382, 96, 14, 1);
  // The jetty.
  shape(s, "rgba(2,12,16,.35)", box(163, 600, 92, bottom - 560, 4), 0);
  for (const x of [162, 238]) shape(s, COLORS.woodDark, circle(x, 604, 7));
  for (let y = 592, i = 0; y < bottom + 20; y += 17, i++) {
    const out = wobble(i) * 3;
    shape(s, mix(COLORS.wood, "#93694d", Math.abs(wobble(i + 5))), box(156 + out, y, 88 - out + wobble(i + 2) * 3, 15, 2.5), 2.2);
    line(s, "rgba(7,26,32,.22)", 1.3, (c) => (c.moveTo(166, y + 6), c.lineTo(206 + wobble(i) * 20, y + 7)));
    for (const x of [163, 237]) shape(s, "rgba(7,26,32,.6)", circle(x, y + 7.5, 1.4), 0);
  }
  return { water, shore };
}

function paintSurface(c, view) {
  const t = view.tick;
  // The moon, broken up by the water.
  c.save();
  c.globalAlpha = 0.2;
  for (let i = -4; i <= 4; i++) {
    const half = Math.sqrt(26 - i * i) * 5.4;
    const slide = Math.sin(t * 0.021 + i * 0.9) * (2 + Math.abs(i) * 0.8);
    shape(c, COLORS.cream, box(306 - half + slide, 152 + i * 6.2, half * 2, 4.4, 2.2), 0);
  }
  c.globalAlpha = 0.07;
  for (let i = 0; i < 16; i++) {
    const y = view.top + ((i * 61.7 + t * 0.05) % (view.bottom - view.top));
    const x = 200 + wobble(i) * 210 + Math.sin(t * 0.008 + i) * 14;
    const long = 22 + Math.abs(wobble(i + 31)) * 40;
    line(c, "#bfe3dc", 2, (c) => (c.moveTo(x - long, y), c.quadraticCurveTo(x, y - 4 + Math.sin(t * 0.03 + i) * 3, x + long, y)));
  }
  c.restore();
}

// ---- What sank --------------------------------------------------------------

// Each works settles in its own place on the bottom. What you see is mostly the
// light of the strokes it was taught, still being made.
const pictures = new WeakMap();
// The deep moves slowly, so it's painted small and only every third tick, then laid
// down in one piece. The softness suits it, and a full pond stays quick on a phone.
const DEEP = { left: 0, top: 70, width: 400, height: 560, scale: 1.6 };
function drawDeep(c, view, game) {
  view.deep ||= Object.assign(document.createElement("canvas"), { width: DEEP.width * DEEP.scale, height: DEEP.height * DEEP.scale });
  const stamp = `${Math.floor(view.tick / 3)} ${game.sunk.length}`;
  if (view.deepStamp !== stamp || view.deepOf !== game) {
    [view.deepStamp, view.deepOf] = [stamp, game];
    const own = view.deep.getContext("2d");
    own.setTransform(1, 0, 0, 1, 0, 0);
    own.clearRect(0, 0, view.deep.width, view.deep.height);
    own.setTransform(DEEP.scale, 0, 0, DEEP.scale, -DEEP.left * DEEP.scale, -DEEP.top * DEEP.scale);
    paintSunk(own, view, game);
  }
  c.drawImage(view.deep, DEEP.left, DEEP.top, DEEP.width, DEEP.height);
}
// Older works circle slowly round the edge of the pond, each in its own place in the
// line. The way leads past the jetty, where nothing floats, so each comes by in full view.
const SLOTS = 16;
const RING = { left: 58, right: 342, top: 142, bottom: 584, round: 62 };
function onRing(share) {
  const { left, right, top, bottom, round } = RING;
  const [w, h, turn] = [right - left - round * 2, bottom - top - round * 2, (Math.PI / 2) * round];
  let at = (((share % 1) + 1) % 1) * (2 * (w + h) + 4 * turn);
  // Each side, then the corner after it.
  for (const [x, y, dx, dy, long, cx, cy, from] of [
    [left + round, bottom, 1, 0, w, right - round, bottom - round, Math.PI / 2],
    [right, bottom - round, 0, -1, h, right - round, top + round, 0],
    [right - round, top, -1, 0, w, left + round, top + round, -Math.PI / 2],
    [left, top + round, 0, 1, h, left + round, bottom - round, Math.PI],
  ]) {
    if (at < long) return [x + dx * at, y + dy * at];
    at -= long;
    if (at < turn) return [cx + Math.cos(from - at / round) * round, cy + Math.sin(from - at / round) * round];
    at -= turn;
  }
  return [left + round, bottom];
}
const mixed = (from, to, u) => from + (to - from) * u;
function paintSunk(c, view, game) {
  const { sunk } = game;
  const t = view.tick;
  const easeOf = (works) => 1 - (1 - Math.min(1, works.t / 260)) ** 2.2;
  const shown = sunk.slice(-SLOTS - 1);
  // The oldest of all are only sparks.
  for (let i = 0; i < Math.min(60, sunk.length - shown.length); i++) {
    const angle = i * 2.39996 + t * 0.0003;
    glow(c, 200 + Math.cos(angle) * (20 + Math.sqrt(i) * 14), 340 + Math.sin(angle) * (30 + Math.sqrt(i) * 20), 9, COLORS.lamp, 0.8);
  }
  shown.forEach((works, k) => {
    const i = sunk.length - shown.length + k;
    const ease = easeOf(works);
    // Folding up begins when the next one comes down on top.
    const fold = k < shown.length - 1 ? easeOf(shown[k + 1]) : 0;
    const [rx, ry] = onRing((i * 7) / SLOTS + 0.07 + t * 0.00004);
    const x = mixed(mixed(works.x, 200, ease), rx, fold);
    const y = mixed(mixed(works.y, 325, ease), ry, fold);
    c.save();
    c.translate(x, y);
    if (fold < 1) {
      const spread = Math.max(...works.things.map((thing) => Math.hypot(thing.x, thing.y) + 40));
      const size = mixed(1, Math.min(0.72, 118 / spread), ease) * (1 - fold * 0.7);
      c.save();
      c.scale(size, size);
      glow(c, 0, 0, Math.min(190, spread * 1.3), "#3f8f7c", 0.34 * ease * (1 - fold));
      // The tin itself fades as it goes down. Its lights are what stays.
      if (!pictures.has(works)) pictures.set(works, sunkenPicture(works));
      const { canvas, reach } = pictures.get(works);
      c.globalAlpha = (1 - fold) * (1 - ease * (0.62 + 0.2 * view.busy));
      c.drawImage(canvas, -reach, -reach, reach * 2, reach * 2);
      c.globalAlpha = 1 - fold;
      paintLights(c, works, t, ease * 0.9, true, mixed(1, Math.min(1.2, 0.7 / size), ease));
      c.restore();
    }
    if (fold > 0) {
      c.globalAlpha = fold * (shown.length > SLOTS && k === 0 ? 1 - easeOf(shown.at(-1)) : 1);
      paintMedallion(c, works, t, 35);
    }
    c.restore();
  });
}

// ---- The player, the cat and the rod ----------------------------------------

function paintAngler(c, view, game) {
  const { rod } = game.fishing;
  const t = view.tick;
  const busy = rod.state === "fight";
  const lean = rod.lean * 7;
  // The cat watches the float, and sits up for a fish.
  const perk = view.purr > 0 || rod.state === "bite" || busy || rod.state === "land" ? 1 : 0;
  view.catLook += ((rod.state === "idle" ? Math.sin(t * 0.004) * 0.3 - 1.4 : Math.atan2(rod.y - 622, rod.x - 226)) - view.catLook) * 0.06;
  c.save();
  c.translate(228, 628);
  const flick = Math.sin(t * (0.03 + perk * 0.14)) * (3 + perk * 3);
  const tail = (c) => (c.moveTo(4, 9), c.bezierCurveTo(13, 16, 12 + flick * 0.5, 24, 3 + flick, 27));
  line(c, INK, 8, tail);
  line(c, "#4b4a50", 4.4, tail);
  shape(c, "#4b4a50", ellipse(0, 2, 9, 12 - perk * 2));
  c.translate(Math.cos(view.catLook) * 4, -9 - perk * 2 + Math.sin(view.catLook) * 2);
  c.rotate(view.catLook + Math.PI / 2);
  for (const s of [-1, 1]) shape(c, "#4b4a50", poly([s * 2, -4], [s * 7.5, -3], [s * 6.5, -11]), 1.8);
  shape(c, "#4b4a50", circle(0, 0, 7.6));
  c.restore();

  const hands = { x: 206 + lean * 0.6, y: 586 - (rod.state === "aim" ? -7 : 0) };
  const tip = rodTip(view, game);
  const pull = busy ? rod.tension : 0;
  const mid = { x: (hands.x + tip.x) / 2 - rod.lean * 9 * (1 + pull), y: (hands.y + tip.y) / 2 - pull * 9 };
  const stick = (c) => (c.moveTo(hands.x - 2, hands.y + 12), c.lineTo(hands.x, hands.y), c.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y));
  c.save();
  c.translate(190 + lean * 0.35, 606);
  c.rotate(rod.lean * 0.14);
  for (const s of [-1, 1]) shape(c, "#3c4a52", box(s * 8 - 5, -17, 10, 16, 5), 2.2);
  shape(c, COLORS.red, ellipse(0, 4, 20, 13));
  line(c, INK, 11, (c) => (c.moveTo(14, 1), c.lineTo(15 + lean * 0.2, -15)));
  line(c, COLORS.red, 6.5, (c) => (c.moveTo(14, 1), c.lineTo(15 + lean * 0.2, -15)));
  shape(c, "#e6b998", circle(15 + lean * 0.2, -18), 1.8);
  const nod = Math.sin(t * 0.03) * 0.7 - (rod.state === "bite" ? 2 : 0);
  shape(c, "#64795a", ellipse(0, 1 + nod, 17, 16));
  shape(c, "#7c9170", circle(0, 0 + nod, 9.5), 1.8);
  shine(c, (c) => c.arc(0, nod, 13, 3.4, 4.6), 0.22);
  c.restore();
  line(c, INK, 5, stick);
  line(c, "#b98d5e", 2.5, stick);
}

function rodTip(view, game) {
  const { rod } = game.fishing;
  const tip = tipOf(rod);
  if (rod.state === "aim") return { x: tip.x + 8, y: tip.y + 26 + Math.min(10, rod.t * 1.4) };
  if (rod.state === "fly" && rod.t < 9) return { x: tip.x, y: tip.y + 20 - rod.t * 4.4 };
  if (rod.state === "fight") {
    const angle = Math.atan2(rod.y - tip.y, rod.x - tip.x);
    const bend = 6 + rod.tension * 15;
    return { x: tip.x + Math.cos(angle) * bend * 0.6, y: tip.y + Math.sin(angle) * bend * 0.3 + Math.sin(view.tick * 0.9) * rod.strain * 2 };
  }
  return tip;
}

function paintLine(c, view, game) {
  const { rod, fish } = game.fishing;
  if (rod.state === "idle" || rod.state === "aim" || rod.state === "land") return;
  const tip = rodTip(view, game);
  let { x, y } = rod;
  let high = 0;
  if (rod.state === "fly") {
    const u = Math.min(1, rod.t / rod.flight);
    x = rod.fromX + (rod.aimX - rod.fromX) * u;
    y = rod.fromY + (rod.aimY - rod.fromY) * u;
    high = Math.sin(u * Math.PI) * 74;
  }
  const fighting = rod.state === "fight";
  const biter = fighting && fish.find((entry) => entry.id === rod.fish);
  if (biter) {
    const nose = lengthOf(biter) * 0.5 * FISH[biter.kind].shape[1];
    x += Math.cos(biter.angle) * nose;
    y += Math.sin(biter.angle) * nose - (biter.air > 0 ? Math.sin((biter.air / 34) * Math.PI) * 34 : 0);
  }
  const sag = fighting ? 14 * (1 - Math.min(1, rod.tension)) : rod.state === "fly" ? -10 : 13;
  const hum = fighting && rod.tension > 0.85 ? Math.sin(view.tick * 2.2) * 2 : 0;
  const color = fighting ? mix(COLORS.cream, COLORS.coral, Math.max(0, Math.min(1, (rod.tension - 0.55) / 0.4))) : COLORS.cream;
  c.save();
  c.globalAlpha = fighting ? 0.95 : 0.7;
  line(c, color, fighting ? 1.9 : 1.3, (c) => (c.moveTo(tip.x, tip.y), c.quadraticCurveTo((tip.x + x) / 2 + hum, (tip.y + y - high) / 2 + sag, x, y - high)));
  c.restore();
  if (fighting) {
    const one = biter;
    if (!one) return;
    // Strain, shown around the fish because that's where the eyes are.
    const r = lengthOf(one) * 0.55 + 20;
    const share = Math.min(1, rod.tension);
    c.save();
    c.translate(one.x + hum, one.y);
    c.globalAlpha = 0.28;
    line(c, INK, 7, (c) => c.arc(0, 0, r, -Math.PI * 0.85, -Math.PI * 0.15));
    c.globalAlpha = 0.95;
    line(c, color, share > 0.85 ? 5.5 : 4, (c) => c.arc(0, 0, r, -Math.PI * 0.85, -Math.PI * (0.85 - 0.7 * share)));
    c.restore();
    return;
  }
  const dip = rod.state === "bite" ? 1 : rod.dip > 0 ? 0.5 * Math.sin((rod.dip / 9) * Math.PI) : 0;
  const hop = rod.hop > 0 ? Math.sin((rod.hop / 10) * Math.PI) * 6 : 0;
  c.save();
  c.translate(x, y - high - hop + Math.sin(view.tick * 0.07) * 0.8);
  if (high > 2) shape(c, "rgba(2,12,16,.35)", ellipse(0, high, 5, 3), 0);
  const size = 1 + high / 120;
  c.scale(size * (1 - dip * 0.35), size * (1 - dip * 0.35));
  c.globalAlpha = 1 - dip * 0.5;
  shape(c, COLORS.cream, circle(0, 0, 7));
  shape(c, "#b8453a", (c) => (c.arc(0, 0, 7, Math.PI, TAU), c.closePath()), 1.8);
  shape(c, INK, circle(0, -1, 1.8), 0);
  c.restore();
  if (rod.state === "bite") {
    const beat = 1 + Math.sin(view.tick * 0.5) * 0.12;
    text(c, "!", x, y - 32, 34 * beat, COLORS.brass);
  }
}

// ---- Overlays ---------------------------------------------------------------

function paintAim(c, view, game) {
  const { rod } = game.fishing;
  const cursor = view.cursor;
  const aiming = rod.state === "aim";
  if (!aiming && !(cursor && rod.state === "idle")) return;
  const [x, y] = aiming ? [rod.aimX, rod.aimY] : [cursor.x, cursor.y];
  const r = 17 + Math.sin(view.tick * 0.14) * 1.5;
  c.save();
  c.globalAlpha = aiming ? 0.9 : 0.5;
  c.setLineDash([5, 6]);
  c.lineDashOffset = -view.tick * 0.4;
  line(c, COLORS.cream, 2, (c) => c.arc(x, y, r, 0, 7));
  c.setLineDash([]);
  shape(c, COLORS.cream, circle(x, y, 2.4), 0);
  c.restore();
}

function paintFlow(c, view, game) {
  const { works } = game;
  const dragging = works.things.some((thing) => thing.dragged || thing.trail);
  // Layouts change far less often than frames are drawn.
  if (!view.links || view.tick % 6 === 0 || view.linksOf !== works.things.length) [view.links, view.linksOf] = [links(works), works.things.length];
  c.save();
  c.globalAlpha = dragging ? 0.7 : 0.26;
  c.setLineDash([3, 9]);
  c.lineDashOffset = -view.tick * 0.5;
  for (const { from, to, flies } of view.links) {
    const [mx, my] = [(from.x + to.x) / 2, (from.y + to.y) / 2];
    // Each way of a round trip bends to its own side.
    const both = view.links.some((other) => other.from === to && other.to === from);
    const bend = flies ? 0 : both ? 0.13 : 0;
    line(c, COLORS.cream, 2.5, (c) => (c.moveTo(from.x, from.y), c.quadraticCurveTo(mx - (to.y - from.y) * bend, my + (to.x - from.x) * bend - (flies ? 60 : 0), to.x, to.y)));
    // An arrowhead halfway, clear of both contraptions.
    const [ax, ay] = [mx - ((to.y - from.y) * bend) / 2, my + ((to.x - from.x) * bend) / 2 - (flies ? 30 : 0)];
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    c.save();
    c.globalAlpha = Math.min(1, c.globalAlpha * 1.9);
    c.setLineDash([]);
    c.translate(ax, ay);
    c.rotate(angle);
    line(c, COLORS.cream, 3, (c) => (c.moveTo(-4, -6), c.lineTo(3, 0), c.lineTo(-4, 6)));
    c.restore();
  }
  for (const thing of works.things) {
    if (!thing.aim || !(thing.trail || thing.dragged)) continue;
    const spot = landingOf(works, thing, { ...(thing.tray[0] || plain(1)), flown: true });
    line(c, COLORS.cream, 2.5, (c) => c.arc(spot.x, spot.y, 16, 0, 7));
  }
  c.setLineDash([]);
  for (const thing of works.things) {
    if (!thing.dragged || thing.kind !== "hand") continue;
    line(c, COLORS.cream, 2, (c) => c.arc(thing.x, thing.y, RULES.reach, 0, 7));
    if (rodInReach(thing)) line(c, COLORS.cream, 2.5, (c) => c.arc(ROD.x, ROD.y, 20, 0, 7));
  }
  c.restore();
}

function paintLesson(c, view, game) {
  const { lesson, works } = game;
  if (!lesson) return;
  const hand = find(works, lesson.hand);
  c.save();
  // With the rod, the whole pond is the lesson, so nothing is dimmed.
  if (lesson.rod) {
    line(c, INK, 9, (c) => c.arc(hand.x, hand.y, 38, 0, 7));
    line(c, COLORS.cream, 5, (c) => c.arc(hand.x, hand.y, 38, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - lesson.t / RULES.rodTape)));
    c.restore();
    return;
  }
  const rod = !lesson.started && rodInReach(hand);
  const around = (x, y, r) => {
    c.beginPath();
    c.rect(view.left - 5, view.top - 5, view.right - view.left + 10, view.bottom - view.top + 10);
    c.moveTo(x + r, y);
    c.arc(x, y, r, 0, TAU, true);
  };
  c.save();
  // Two lights that overlap: one cut from the clip, the other from the fill.
  if (rod) (around(ROD.x, ROD.y, ROD.r), c.clip("evenodd"));
  c.fillStyle = "rgba(4,16,20,.62)";
  around(hand.x, hand.y, RULES.reach);
  c.fill("evenodd");
  c.restore();
  if (rod) {
    c.globalAlpha = 0.75 + 0.25 * Math.sin(view.tick * 0.1);
    line(c, COLORS.cream, 4, (c) => c.arc(ROD.x, ROD.y, ROD.r - 1, 0, 7));
  }
  c.globalAlpha = 0.35;
  line(c, COLORS.cream, 7, (c) => c.arc(hand.x, hand.y, RULES.reach, 0, 7));
  c.globalAlpha = 1;
  const left = 1 - lesson.t / RULES.tape;
  if (lesson.idle > 30 && !lesson.open) c.globalAlpha = 0.55 + 0.45 * Math.sin(view.tick * 0.2);
  line(c, COLORS.cream, 7, (c) => c.arc(hand.x, hand.y, RULES.reach, -Math.PI / 2, -Math.PI / 2 + TAU * left));
  for (const thing of works.things) {
    if (!inReach(hand, thing)) continue;
    const handle = handleOf(thing);
    c.globalAlpha = lesson.open?.target === thing.id ? 1 : 0.5 + 0.3 * Math.sin(view.tick * 0.1);
    line(c, COLORS.cream, 2.5, (c) => c.arc(handle.x, handle.y, handle.r + 5, 0, 7));
  }
  // A lamp can be shown to a hand like any handle.
  for (const { lamp } of readyGroups(game)) if (Math.hypot(lamp.x - hand.x, lamp.y - hand.y) <= RULES.lampReach) (glow(c, lamp.x, lamp.y, 60, COLORS.lamp, 0.5), line(c, COLORS.cream, 3, (c) => c.arc(lamp.x, lamp.y, 34, 0, 7)));
  c.restore();
}

// What a drawer or a pen is being pulled toward, and what letting go there would do.
function paintCarried(c, view, game, tended) {
  for (const tool of game.works.things) {
    if (!tool.reachTo) continue;
    const { x, y } = tool.reachTo;
    const handle = handleOf(tool);
    const mine = tool.holder === "player";
    if (mine) {
      // Worked out afresh every few ticks, however many of them go by between two pictures, and less
      // often on a phone that takes long over it.
      if (!view.plan || view.tick - view.planned >= view.rest) {
        const began = performance.now();
        view.plan = preview(game, tool) || {};
        view.planned = view.tick;
        view.rest = Math.max(4, Math.min(15, Math.round((performance.now() - began) / 4)));
      }
      const { from, parts, next, price, why } = view.plan;
      for (const { id } of from || []) {
        const thing = find(game.works, id);
        if (thing) line(c, COLORS.cream, 3, (c) => c.arc(thing.x, thing.y, 36, 0, 7));
      }
      if (parts) parts.forEach((part, i) => {
        if (next !== null && i < next) return;
        c.globalAlpha = next === null ? 0.5 : i === next ? 0.8 : 0.22;
        ghost(c, part.kind, part.x, part.y);
        c.globalAlpha = 1;
      });
      if (parts && next !== null) line(c, COLORS.cream, 2.5, (c) => c.arc(parts[next].x, parts[next].y, 40, 0, 7));
      if (view.plan.price !== undefined || why) view.label = { words: why || money(price), x: inside(why || money(price), x, 17), y: y - 58 };
    }
    const cord = (c) => (c.moveTo(handle.x, handle.y), c.quadraticCurveTo((handle.x + x) / 2, (handle.y + y) / 2 + 22, x, y));
    line(c, INK, 7, cord);
    line(c, COLORS.cream, 3.5, cord);
    c.save();
    c.translate(x, y);
    (tool.kind === "box" ? knob : pen)(c, tended.get(tool.id));
    c.restore();
  }
}
const clampTo = (value, low, high) => Math.max(low, Math.min(high, value));
// What's next in the lid, what it costs, and why it's waiting.
function paintTool(c, view, game, thing) {
  let words = thing.note;
  if (thing.kind === "box") {
    const plan = thing.lap || (game.sunk.length && { parts: [...game.sunk.at(-1).things].sort((a, b) => a.id - b.id), next: 0 });
    if (plan) {
      ghost(c, plan.parts[plan.next].kind, thing.x, thing.y - 15, 0.27);
      words ||= money(partPrice(game, plan.parts, plan.next));
    }
  } else if (thing.kind === "ditto" && thing.pattern) words ||= money(setPrice(game, thing.pattern));
  // Said out loud a moment ago, it isn't written underneath as well.
  if (words && !view.pops.some((one) => one.words === words && Math.hypot(one.x - thing.x, one.y - thing.y) < 120)) view.notes.push({ words, x: inside(words, thing.x, 12), y: thing.y + 41 });
}

// How far under the player has pushed a thing's works, from 0 to 1.
const pushOf = (game, thing) => (game.push?.key.split(",").includes(String(thing.id)) ? Math.min(1, game.push.t / PUSH) : 0);
function paintLanterns(c, view, game) {
  for (const group of readyGroups(game)) {
    const beat = Math.sin(view.tick * 0.07);
    // A big works has lamps enough of its own.
    if (group.things.length < 12) for (const thing of group.things) glow(c, thing.x, thing.y, 70, COLORS.lamp, 0.2 + beat * 0.04);
    const share = pushOf(game, group.things[0]);
    const { x } = group.lamp;
    const y = group.lamp.y + beat * 2 * (1 - share);
    glow(c, x, y, 64 + share * 60, COLORS.lamp, 0.55 + share * 0.3);
    c.save();
    c.translate(x, y);
    c.scale(1 - share * 0.16, 1 - share * 0.16);
    // Its rim is brass until a hand sees to it. One that's been told to stay shows two bars.
    const wanted = group.kept || !lampHand(game, group);
    shape(c, wanted ? COLORS.brass : COLORS.tin, circle(0, 0, 27), 3);
    shape(c, COLORS.lamp, circle(0, 0, 20), 2.4);
    // The rim lights up as the hand's patience runs out.
    const waited = wanted ? 0 : Math.min(1, (game.tick - group.since) / RULES.savor);
    if (waited) line(c, COLORS.lamp, 4.5, (c) => c.arc(0, 0, 23.5, -Math.PI / 2, -Math.PI / 2 + TAU * waited));
    if (group.kept) line(c, INK, 5, (c) => (c.moveTo(-5, -7), c.lineTo(-5, 7), c.moveTo(5, -7), c.lineTo(5, 7)));
    else line(c, INK, 4, (c) => (c.moveTo(0, -10), c.lineTo(0, 8), c.moveTo(-7, 2), c.lineTo(0, 9), c.lineTo(7, 2)));
    c.restore();
    if (share > 0) {
      line(c, INK, 9, (c) => c.arc(x, y, 34, 0, TAU));
      line(c, COLORS.lamp, 5, (c) => c.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + TAU * share));
    }
  }
}

function paintFocus(c, view) {
  const { focus, throwAt } = view;
  if (throwAt) line(c, "#ffffff", 3, (c) => (c.arc(throwAt.x, throwAt.y, 30, 0, 7), c.moveTo(throwAt.x + 6, throwAt.y), c.arc(throwAt.x, throwAt.y, 6, 0, 7)));
  if (!focus) return;
  c.save();
  c.setLineDash([7, 5]);
  c.lineDashOffset = view.tick * 0.5;
  line(c, INK, 6, (c) => c.arc(focus.x, focus.y, focus.r + 6, 0, 7));
  line(c, "#ffffff", 3, (c) => c.arc(focus.x, focus.y, focus.r + 6, 0, 7));
  c.restore();
}

function paintCard(c, view) {
  const { card } = view;
  if (!card) return;
  const age = card.age;
  const pop = age < 14 ? 1 + Math.sin((age / 14) * Math.PI) * 0.14 - (1 - age / 14) ** 2 : 1;
  c.save();
  c.globalAlpha = Math.max(0, Math.min(1, (card.until - age) / 18));
  c.translate(200, 478);
  c.rotate(-0.03);
  c.scale(pop, pop);
  shape(c, "rgba(2,12,16,.4)", box(-96, -57, 198, 126, 10), 0);
  shape(c, COLORS.cream, box(-100, -64, 200, 126, 10), 2.6);
  shape(c, null, box(-94, -58, 188, 114, 7), 1.4, "rgba(138,74,64,.6)");
  c.save();
  c.translate(0, -17);
  c.rotate(Math.sin(age * 0.45) * Math.max(0, 0.16 - age * 0.0025));
  fishFromSide(c, card.kind, card.width);
  c.restore();
  const name = FISH[card.kind].name;
  text(c, name, -86, 31, 17, INK, "left", false);
  text(c, `${card.cm} cm`, -86, 48, 12, COLORS.red, "left", false);
  text(c, money(card.price), 86, 37, 23, INK, "right", false);
  if (card.badge) {
    c.translate(-70, -60);
    c.rotate(-0.12);
    shape(c, COLORS.red, box(-36, -11, 74, 22, 11), 2);
    text(c, card.badge, 1, 1, 12, COLORS.cream, "center", false);
  }
  c.restore();
}

// ---- Effects ----------------------------------------------------------------

const ring = (view, x, y, size, strength = 0.6, wait = 0) => view.rings.push({ x, y, size, strength, age: -wait });
function splash(view, x, y, amount, lift = 1) {
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * TAU;
    const speed = 0.5 + Math.random() * 1.8 * lift;
    view.drops.push({ x, y, z: 2, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.7, vz: 1.6 + Math.random() * 2.6 * lift, size: 1.3 + Math.random() * 2.3 });
  }
}
// Keeps the middle of a label where the whole of it is on the screen.
const inside = (words, x, size) => {
  const half = Math.min(196, words.length * size * 0.3 + 6);
  return clampTo(x, half, 400 - half);
};
function pop(view, words, x, y, size = 15, color = COLORS.cream, long = size > 40 ? 150 : 62) {
  // Said again before it has faded, it starts over instead of piling up.
  if (!/^[+×]/.test(words)) view.pops = view.pops.filter((one) => one.words !== words || Math.hypot(one.x - x, one.y - y) > 60);
  const near = view.pops.find((one) => one.age < 10 && Math.hypot(one.x - x, one.y - y) < 26);
  if (near) y = near.y - 15;
  view.pops.push({ words, x: inside(words, x, size), y, size, color, long, age: 0 });
  if (view.pops.length > 40) view.pops.shift();
}

// Sales made together in one place add up to one label.
function sale(view, amount, x, y, size) {
  const near = view.pops.find((one) => one.amount && one.age < 14 && Math.hypot(one.x - x, one.y - y) < 30);
  if (near) {
    near.amount += amount;
    near.words = `+${money(near.amount)}`;
    near.size = Math.min(24, Math.max(near.size + 0.6, size));
    return;
  }
  pop(view, `+${money(amount)}`, x, y, size);
  view.pops.at(-1).amount = amount;
}

export function feed(view, game) {
  // A hand's catch shouldn't interrupt whatever the player is doing.
  const calm = handOnRod(game);
  for (const event of game.events) {
    const { type, x, y } = event;
    if (calm && type === "hooked") (ring(view, x, y, 60, 0.8), splash(view, x, y, 10));
    else if (calm && (type === "missed" || type === "startled")) ring(view, x, y, 20, 0.4);
    else if (event.byHand && !event.first && !event.record) pop(view, `+${money(event.price)}`, x + 34, y - 20, 15);
    else if (type === "washed") (ring(view, x, y, 44, 0.4), event.count && splash(view, x, y, 3, 0.5));
    else if (type === "copied") ring(view, x, y, 52, 0.6);
    else if (type === "flung") ((view.shake = Math.max(view.shake, event.who === "player" ? 2.5 : 0)), ring(view, x, y, 58, 0.6));
    else if (type === "landed") event.wet ? (splash(view, x, y, 7), ring(view, x, y, 36, 0.8)) : ring(view, x, y, 30, 0.4);
    else if (type === "toofar") pop(view, "out of its reach", x, y - 30, 14);
    else if (type === "putback") pop(view, `+${money(event.refund)}`, x, y, 17);
    else if (type === "tookrod") pop(view, "yours again", x + 44, y - 34, 14);
    else if (type === "plop") (ring(view, x, y, 46, 0.9), ring(view, x, y, 70, 0.5, 9), splash(view, x, y, 9));
    else if (type === "clonk") ((view.shake = 3), splash(view, x, y, 4));
    else if (type === "nibble") ring(view, x, y, 20, 0.6);
    else if (type === "twitch") (ring(view, x, y, 34, 0.7), splash(view, x, y, 3, 0.6));
    else if (type === "noticed") ring(view, x, y, 16, 0.3);
    else if (type === "bite") (ring(view, x, y, 40, 1), ring(view, x, y, 60, 0.7, 6), splash(view, x, y, 8));
    else if (type === "hooked") ((view.shake = 7), (view.flash = 5), ring(view, x, y, 86, 1), splash(view, x, y, 20, 1.5));
    else if (type === "run") (ring(view, x, y, 48, 0.8), splash(view, x, y, 6));
    else if (type === "leap") (splash(view, x, y, 16, 1.5), ring(view, x, y, 56, 0.9));
    else if (type === "splash" || type === "lifted") ((view.shake = type === "lifted" ? 5 : 3), splash(view, x, y, 12 + event.cm * 0.25, 1.5), ring(view, x, y, 76, 1), ring(view, x, y, 104, 0.6, 8));
    else if (type === "snapped") ((view.shake = 8), splash(view, x, y, 12, 1.3), pop(view, "slipped off", x, y - 18, 15));
    else if (type === "missed") pop(view, "gone", x, y - 18, 14);
    else if (type === "startled") (ring(view, x, y, 26, 0.5), pop(view, "too soon", x, y - 22, 14));
    else if (type === "caught") view.card = { ...event, age: 0, until: event.first ? 190 : 120, badge: event.first ? "first one" : event.record ? "biggest" : "", width: Math.min(172, 84 + event.cm * 1.25) };
    else if (type === "cat") ((view.purr = 70), pop(view, ["mrrp", "prrr", "mrow?"][view.tick % 3], x + 30, y - 14, 15));
    else if (type === "sold") sale(view, event.amount, x, y, Math.min(24, 13 + event.count * 1.1));
    else if (type === "stamped") ((view.shake = Math.max(view.shake, event.who === "player" ? 2.5 : 0)), ring(view, x, y, 66, 0.5));
    else if (type === "tooted") ring(view, x, y, event.count ? 92 : 60, 0.7);
    else if (type === "ownkey") pop(view, "can't reach its own key", x, y - 42, 13);
    else if (type === "learned") (ring(view, x, y, 80, 0.8), pop(view, "got it", x, y - 42, 15));
    else if (type === "ready") ring(view, x, y, 130, 0.9);
    else if (type === "bought") view.landings.push({ x, y, in: 50 });
    else if (type === "refused") event.who === "player" && pop(view, event.why, x, y - 44, 15);
    else if (type === "rung") ring(view, x, y, 74, 0.5);
    else if (type === "schooled") (ring(view, x, y, 70, 0.8), pop(view, "got it", x, y - 42, 15), view.chalk.push({ ...event, age: 0 }));
    else if (type === "dittoed") (ring(view, x, y, 120, 0.9), pop(view, "ditto", x, y - 20, 22));
    else if (type === "kept") pop(view, "stays up", x, y - 34, 15);
    else if (type === "unkept") pop(view, "may sink", x, y - 34, 15);
    else if (type === "sank") {
      view.shake = 6;
      for (let i = 0; i < 5; i++) ring(view, x, y, 90 + i * 50, 1 - i * 0.14, i * 10);
      for (let i = 0; i < 46; i++) view.drops.push({ bubble: true, x: x + (Math.random() - 0.5) * 150, y: y + (Math.random() - 0.5) * 120, wait: Math.random() * 150, size: 2 + Math.random() * 5, life: 60 });
      pop(view, `×${event.parts}`, x, y, 46, COLORS.lamp);
      pop(view, `still earning ${money(event.rate)} a second`, 200, y + 74, 16, COLORS.lamp, 210);
    }
  }
}

export function tickView(view, game) {
  view.tick++;
  const { rod } = game.fishing;
  view.shake *= 0.82;
  view.busy += ((game.works.things.length ? 1 : 0) - view.busy) * 0.03;
  if (view.purr > 0) view.purr--;
  if (view.flash > 0) view.flash--;
  for (const one of view.rings) one.age++;
  view.rings = view.rings.filter((one) => one.age < 60);
  for (const drop of view.drops) {
    if (drop.bubble) {
      if (drop.wait > 0) drop.wait--;
      else ((drop.life -= 1), (drop.y -= 0.35));
      continue;
    }
    drop.x += drop.vx;
    drop.y += drop.vy;
    drop.z += drop.vz;
    drop.vz -= 0.19;
  }
  view.drops = view.drops.filter((drop) => (drop.bubble ? drop.life > 0 : drop.z > 0));
  for (const one of view.pops) one.age++;
  view.pops = view.pops.filter((one) => one.age < one.long);
  if (view.card) {
    view.card.age++;
    if (rod.state === "wait" && view.card.until - view.card.age > 18) view.card.until = view.card.age + 18;
    if (view.card.age >= view.card.until) view.card = null;
  }
  for (const landing of view.landings) if (--landing.in <= 0) {
    splash(view, landing.x, landing.y, 18, 1.5);
    ring(view, landing.x, landing.y, 96, 1);
  }
  view.landings = view.landings.filter((landing) => landing.in > 0);
  for (const one of view.chalk) one.age++;
  view.chalk = view.chalk.filter((one) => one.age < 44);
  if (!game.works.things.some((thing) => thing.reachTo && thing.holder === "player")) view.plan = null;
  // Now and then a bubble brings up what the bottom has earned.
  if (game.sunk.length && view.tick % 150 === 0) {
    const works = game.sunk[Math.floor(view.tick / 150) % game.sunk.length];
    const rate = game.sunk.reduce((sum, one) => sum + one.rate, 0);
    const x = 70 + ((works.parts * 53 + view.tick * 0.37) % 260);
    pop(view, `+${money(rate * 2.5)}`, x, 250 + ((view.tick * 0.61) % 190), 14, COLORS.lamp);
    for (let i = 0; i < 4; i++) view.drops.push({ bubble: true, x: x + Math.random() * 24 - 12, y: 262 + ((view.tick * 0.61) % 190), wait: i * 7, size: 2 + Math.random() * 3, life: 50 });
  }
}

export function draw(view, game) {
  const { c, canvas } = view;
  const { fishing, works } = game;
  const { rod } = fishing;
  const t = view.tick;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.drawImage(view.backdrop.water, 0, 0);
  frame(view, c);
  if (view.shake > 0.3) c.translate(Math.sin(t * 2.1) * view.shake * 0.6, Math.cos(t * 2.7) * view.shake * 0.6);
  if (game.sunk.length) drawDeep(c, view, game);
  for (const fish of fishing.fish) if (!["fight", "landing"].includes(fish.mode)) fishFromAbove(c, fish, fish.mode === "nibble" || fish.mode === "bite" ? 0.55 : 0.26);
  paintSurface(c, view);
  for (const one of view.rings) {
    if (one.age < 0) continue;
    const u = one.age / 60;
    c.globalAlpha = one.strength * (1 - u) ** 1.5 * 0.8;
    line(c, "#d6efe6", 2.4 * (1 - u) + 0.5, (c) => c.ellipse(one.x, one.y, one.size * (1 - (1 - u) ** 2.4), one.size * 0.86 * (1 - (1 - u) ** 2.4), 0, 0, 7));
  }
  c.globalAlpha = 1;
  paintFlow(c, view, game);
  for (const good of works.goods) if (!good.wait) {
    const up = good.air ? Math.sin((good.air.t / good.air.long) * Math.PI) : 0;
    if (!up) minnow(c, good.x, good.y, (good.angle || 0) + Math.sin(t * 0.5 + good.y) * 0.16, good);
  }
  const tended = new Map(works.things.map((thing) => [thing.id, isTended(works, thing)]));
  const afloat = [...works.things].sort((a, b) => a.y - b.y);
  for (const thing of afloat) {
    if (thing.dragged) continue;
    const share = pushOf(game, thing);
    c.save();
    c.globalAlpha = 1 - share * 0.45;
    c.translate(thing.x, thing.y + share * 7);
    const size = 1 - share * 0.09 + (thing.lifting || 0) * 0.1;
    c.scale(size, size);
    c.translate(-thing.x, -thing.y);
    drawThing(c, thing, tended.get(thing.id), t);
    c.restore();
    if (THINGS[thing.kind].tool && !thing.arrive) paintTool(c, view, game, thing);
  }
  // Whatever is flying passes over everything.
  for (const good of works.goods) if (good.air && !good.wait) {
    const up = Math.sin((good.air.t / good.air.long) * Math.PI);
    shape(c, "rgba(2,12,16,.4)", ellipse(good.x, good.y, 7, 4), 0);
    minnow(c, good.x, good.y - up * 64, (good.angle || 0) + Math.sin(t * 0.3) * 0.2, good, 1.1 + up * 0.6);
  }
  const caught = fishing.fish.find((fish) => fish.mode === "fight");
  if (caught) {
    const up = caught.air > 0 ? Math.sin((caught.air / 34) * Math.PI) : 0;
    if (up) shape(c, "rgba(2,12,16,.4)", ellipse(caught.x, caught.y, lengthOf(caught) * 0.4, 7), 0);
    fishFromAbove(c, { ...caught, y: caught.y - up * 34, swim: caught.swim + up * 4 }, 1);
  }
  const { shore } = view.backdrop;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(shore, 0, 0, canvas.width, canvas.height);
  c.restore();
  for (const thing of works.things) if (thing.kind === "hand" && thing.id !== game.lesson?.hand && !thing.arrive && !thing.fishing) arm(c, thing, t);
  paintLanterns(c, view, game);
  view.label = null;
  paintCarried(c, view, game, tended);
  // A lesson on its way across the pond, as a squiggle of chalk.
  for (const one of view.chalk) {
    const u = one.age / 44;
    const [cx, cy] = [one.fromX + (one.x - one.fromX) * u, one.fromY + (one.y - one.fromY) * u - Math.sin(u * Math.PI) * 50];
    line(c, INK, 7, (c) => c.arc(cx, cy, 9, u * 9, u * 9 + 5));
    line(c, "#ffffff", 3.5, (c) => c.arc(cx, cy, 9, u * 9, u * 9 + 5));
  }
  paintAngler(c, view, game);
  for (const thing of afloat) if (thing.dragged) {
    c.save();
    c.translate(thing.x, thing.y);
    if (thing.boxed) c.scale(0.6, 0.6);
    else if (thing.lifting) c.scale(1.1, 1.1);
    c.translate(-thing.x, -thing.y);
    drawThing(c, thing, tended.get(thing.id), t);
    c.restore();
  }
  for (const thing of works.things) if (thing.fishing) arm(c, thing, t);
  paintAim(c, view, game);
  paintLine(c, view, game);
  const landing = fishing.fish.find((fish) => fish.mode === "landing");
  if (landing) {
    const u = Math.min(1, rod.t / 34);
    c.save();
    c.translate(landing.fromX + (HOME.x - 4 - landing.fromX) * u, landing.fromY + (HOME.y + 44 - landing.fromY) * u - Math.sin(u * Math.PI) * 96);
    c.rotate(Math.sin(rod.t * 0.55) * 0.5 - 0.4);
    fishFromSide(c, landing.kind, lengthOf(landing) * 1.25);
    c.restore();
  }
  for (const drop of view.drops) {
    if (drop.bubble) {
      if (drop.wait > 0) continue;
      c.globalAlpha = Math.min(0.7, drop.life / 30);
      line(c, COLORS.lamp, 1.5, (c) => c.arc(drop.x, drop.y, drop.size, 0, 7));
    } else {
      c.globalAlpha = 0.9;
      c.fillStyle = "#d6efe6";
      c.beginPath();
      c.arc(drop.x, drop.y - drop.z, drop.size, 0, 7);
      c.fill();
    }
  }
  c.globalAlpha = 1;
  paintLesson(c, view, game);
  const { lesson } = game;
  if (lesson) {
    // While being taught, the glove rides on the player's finger.
    const hand = find(works, lesson.hand);
    arm(c, view.finger && lesson.started ? { ...hand, hx: view.finger.x, hy: view.finger.y, gripping: lesson.open, tape: {}, spring: 1 } : hand, t);
  }
  paintFocus(c, view);
  if (view.label) text(c, view.label.words, view.label.x, view.label.y, 17);
  // What a tool has to say isn't hidden by whatever floats beside it.
  const written = [];
  for (const note of view.notes.splice(0).sort((a, b) => a.y - b.y)) {
    // Two that would run into each other go one under the other.
    for (const one of written) if (Math.abs(one.x - note.x) < (one.words.length + note.words.length) * 3.6 && note.y - one.y < 14) note.y = one.y + 14;
    written.push(note);
    text(c, note.words, note.x, note.y, 12, COLORS.cream);
  }
  for (const one of view.pops) {
    const u = one.age / one.long;
    c.globalAlpha = Math.min(1, (1 - u) * 2.4);
    const size = one.size * (one.age < 8 ? 0.6 + one.age * 0.06 : 1.02);
    text(c, one.words, one.x, one.y - 34 * (1 - (1 - u) ** 2), size, one.color);
  }
  c.globalAlpha = 1;
  paintCard(c, view);
  if (view.flash) {
    c.fillStyle = `rgba(243,230,200,${view.flash * 0.035})`;
    c.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top);
  }
}
