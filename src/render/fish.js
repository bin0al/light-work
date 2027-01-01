import { FISH } from "../data/fish.js";
import { lengthOf } from "../sim/fishing.js";
import { glow, INK, line, mix, poly, shape } from "./ink.js";

// Seen from above, under water. `clear` goes from 0 (a shadow) to 1 (at the surface).
export function fishFromAbove(c, fish, clear = 0) {
  const kind = FISH[fish.kind];
  const long = lengthOf(fish) * kind.shape[1];
  const half = long * (0.07 + kind.shape[0] * 0.36);
  const spine = [];
  const bend = kind.weave > 1 ? 0.16 : 0.1;
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    spine.push([long * (0.5 - u), Math.sin(fish.swim * 1.1 - u * 3.4) * bend * long * u * u, half * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.13)) ** 0.8]);
  }
  const body = (c) => {
    spine.forEach(([x, y, w], i) => (i ? c.lineTo(x, y - w) : c.moveTo(x + w * 0.5, y)));
    [...spine].reverse().forEach(([x, y, w]) => c.lineTo(x, y + w));
    c.closePath();
  };
  const [tx, ty] = spine[10];
  const sway = Math.sin(fish.swim * 1.1 - 3.8) * long * 0.1;
  const tail = (c) => {
    c.moveTo(tx + 3, ty);
    c.quadraticCurveTo(tx - long * 0.1, ty + sway - half * 0.4, tx - long * 0.2, ty + sway - half * 0.85);
    c.quadraticCurveTo(tx - long * 0.12, ty + sway, tx - long * 0.2, ty + sway + half * 0.85);
    c.quadraticCurveTo(tx - long * 0.1, ty + sway + half * 0.4, tx + 3, ty);
  };
  const fins = (c) => {
    for (const s of [-1, 1]) {
      c.moveTo(long * 0.2, s * half * 0.8);
      c.quadraticCurveTo(long * 0.08, s * half * 2, -long * 0.03, s * half * 1.7);
      c.lineTo(long * 0.06, s * half * 0.7);
    }
  };
  const back = mix("#0a2a31", kind.back, 0.25 + clear * 0.75);
  c.save();
  c.translate(fish.x, fish.y);
  c.save();
  c.translate(5, 9);
  c.rotate(fish.angle);
  c.globalAlpha *= 0.22;
  c.fillStyle = "#020b0e";
  c.beginPath();
  body(c);
  tail(c);
  c.fill();
  c.restore();
  c.rotate(fish.angle);
  c.globalAlpha *= 0.78 + clear * 0.22;
  if (kind.glows) glow(c, 0, 0, long * 0.8, kind.belly, 0.3);
  const edge = clear > 0.5 ? 2 : 0;
  shape(c, mix("#0a2a31", kind.fin, 0.3 + clear * 0.7), tail, edge);
  shape(c, mix("#0a2a31", kind.fin, 0.3 + clear * 0.7), fins, edge);
  shape(c, back, body, edge);
  line(c, mix("#0a2a31", kind.belly, 0.16 + clear * 0.3), Math.max(1.4, half * 0.3), (c) => {
    c.moveTo(spine[2][0], spine[2][1]);
    for (let i = 3; i < 9; i++) c.lineTo(spine[i][0], spine[i][1]);
  });
  if (kind.stripes) for (let i = 2; i < 8; i++) line(c, "rgba(5,24,28,.45)", long * 0.035, (c) => (c.moveTo(spine[i][0], spine[i][1] - spine[i][2] * 0.8), c.lineTo(spine[i][0], spine[i][1] + spine[i][2] * 0.8)));
  c.restore();
}

// Side view, for the landing card and the journal. Nose to the left, centered on 0,0.
export function fishFromSide(c, id, width, known = true) {
  const kind = FISH[id];
  const long = width * 0.8;
  const half = long * (0.05 + kind.shape[0] * 0.66);
  const dark = "#173a41";
  const color = (value) => (known ? value : dark);
  const body = (c) => {
    c.moveTo(-long * 0.5, half * 0.05);
    c.bezierCurveTo(-long * 0.34, -half * 1.05, -long * 0.02, -half * 1.35, long * 0.4, -half * 0.22);
    c.lineTo(long * 0.4, half * 0.22);
    c.bezierCurveTo(0, half * 1.35, -long * 0.34, half * 1.05, -long * 0.5, half * 0.05);
    c.closePath();
  };
  c.save();
  c.translate(-width * 0.04, 0);
  const tail = Math.max(half * 0.85, long * 0.1);
  shape(c, color(kind.fin), (c) => {
    c.moveTo(long * 0.37, 0);
    c.quadraticCurveTo(long * 0.5, -tail * 0.5, long * 0.6, -tail);
    c.quadraticCurveTo(long * 0.53, 0, long * 0.6, tail);
    c.quadraticCurveTo(long * 0.5, tail * 0.5, long * 0.37, 0);
  });
  const ridge = Math.max(half * 0.55, long * 0.05);
  shape(c, color(kind.fin), (c) => (c.moveTo(-long * 0.1, -half * 0.8), c.quadraticCurveTo(long * 0.02, -half - ridge, long * 0.2, -half * 0.8), c.lineTo(long * 0.14, -half * 0.4), c.closePath()));
  shape(c, color(kind.fin), (c) => (c.moveTo(-long * 0.06, half * 0.7), c.quadraticCurveTo(long * 0.03, half + ridge, long * 0.12, half * 0.75), c.closePath()));
  const fill = c.createLinearGradient(0, -half, 0, half);
  fill.addColorStop(0.15, kind.back);
  fill.addColorStop(0.55, kind.belly);
  shape(c, known ? fill : dark, body);
  if (known) {
    c.save();
    c.beginPath();
    body(c);
    c.clip();
    if (kind.stripes) for (let i = 0; i < 5; i++) shape(c, "rgba(40,58,36,.55)", poly([-long * 0.22 + i * long * 0.12, -half * 1.2], [-long * 0.16 + i * long * 0.12, -half * 1.2], [-long * 0.19 + i * long * 0.12, half * 0.45]), 0);
    if (kind.spots) for (let i = 0; i < 22; i++) shape(c, "rgba(226,222,170,.5)", (c) => c.ellipse(-long * 0.3 + ((i * 37) % 64) * long * 0.011, -half * 0.75 + ((i * 23) % 12) * half * 0.1, long * 0.014, long * 0.009, 0, 0, 7), 0);
    if (kind.scales) for (let y = -1; y < 1; y += 0.34) for (let x = -0.25; x < 0.4; x += 0.065) line(c, "rgba(70,44,22,.35)", 1, (c) => c.arc(x * long, y * half, long * 0.032, -1.2, 1.2));
    line(c, "rgba(255,255,255,.35)", half * 0.1, (c) => (c.moveTo(-long * 0.32, -half * 0.5), c.quadraticCurveTo(0, -half * 0.9, long * 0.26, -half * 0.3)));
    line(c, "rgba(7,26,32,.5)", 1.6, (c) => c.arc(-long * 0.36, 0, half * 0.62, -0.9, 0.9));
    if (id === "tin") {
      for (const x of [-0.2, 0, 0.2]) shape(c, INK, (c) => c.arc(x * long, 0, 1.4, 0, 7), 0);
      line(c, INK, 1.2, (c) => (c.moveTo(-long * 0.3, half * 0.3), c.lineTo(long * 0.4, half * 0.1)));
    }
    c.restore();
    shape(c, "#f3e6c8", (c) => c.arc(-long * 0.38, -half * 0.16, Math.max(3, long * 0.032), 0, 7), 1.4);
    shape(c, INK, (c) => c.arc(-long * 0.385, -half * 0.16, Math.max(1.5, long * 0.015), 0, 7), 0);
  }
  c.restore();
}
