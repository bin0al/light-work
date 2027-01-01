// Shared drawing helpers and the palette. Every shape is printed like tin litho:
// a flat fill slightly out of register with its dark outline.
export const INK = "#071a20";
export const COLORS = {
  deep: "#0b2229", water: "#14414a", shallow: "#1c5259", reed: "#2f5d46", wood: "#7a5640", woodDark: "#5b3d2e",
  cream: "#f3e6c8", blue: "#4a6b7c", red: "#8a4a40", tin: "#93a3a3", brass: "#f2b632", lamp: "#c9f2c0", coral: "#ff6b4a",
};

export function shape(c, fill, path, width = 2.4, ink = INK) {
  c.beginPath();
  path(c);
  if (fill) {
    c.save();
    c.translate(0.9, 0.8);
    c.fillStyle = fill;
    c.fill();
    c.restore();
  }
  if (width) {
    c.lineWidth = width;
    c.strokeStyle = ink;
    c.lineJoin = c.lineCap = "round";
    c.stroke();
  }
}
export const circle = (x, y, r) => (c) => c.arc(x, y, r, 0, Math.PI * 2);
export const ellipse = (x, y, rx, ry, turn = 0) => (c) => c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
export const box = (x, y, w, h, r) => (c) => c.roundRect(x, y, w, h, r);
export const poly = (...points) => (c) => {
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
};
export function line(c, color, width, path) {
  c.beginPath();
  path(c);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = "round";
  c.stroke();
}
export function shine(c, path, alpha = 0.35) {
  line(c, `rgba(255,255,255,${alpha})`, 2, path);
}
export function mix(a, b, t) {
  const read = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [from, to] = [read(a), read(b)];
  return `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * t)).join(",")})`;
}
// One soft dot per color, painted once. Building gradients every frame is slow on phones.
const dots = new Map();
function dotOf(color) {
  if (!dots.has(color)) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const c = canvas.getContext("2d");
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, color);
    g.addColorStop(1, `${color}00`);
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    dots.set(color, canvas);
  }
  return dots.get(color);
}
export function glow(c, x, y, r, color, alpha) {
  const [oldAlpha, oldMode] = [c.globalAlpha, c.globalCompositeOperation];
  c.globalAlpha = oldAlpha * alpha;
  c.globalCompositeOperation = "lighter";
  c.drawImage(dotOf(color), x - r, y - r, r * 2, r * 2);
  c.globalAlpha = oldAlpha;
  c.globalCompositeOperation = oldMode;
}
export function text(c, words, x, y, size, color = COLORS.cream, align = "center", outline = true) {
  c.font = `700 ${size}px ui-rounded, "Trebuchet MS", "Segoe UI", sans-serif`;
  c.textAlign = align;
  c.textBaseline = "middle";
  if (outline) {
    c.lineWidth = Math.max(3, size * 0.24);
    c.strokeStyle = INK;
    c.lineJoin = "round";
    c.strokeText(words, x, y);
  }
  c.fillStyle = color;
  c.fillText(words, x, y);
}

// Draws something that never changes from a picture of itself. `half` is its reach from 0,0.
const pictures = new Map();
export function baked(c, name, half, paint) {
  if (!pictures.has(name)) {
    const canvas = document.createElement("canvas");
    const scale = 3;
    canvas.width = canvas.height = half * 2 * scale;
    const own = canvas.getContext("2d");
    own.scale(scale, scale);
    own.translate(half, half);
    paint(own);
    pictures.set(name, canvas);
  }
  c.drawImage(pictures.get(name), -half, -half, half * 2, half * 2);
}
