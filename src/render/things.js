// The contraptions. Handles are brass while they need the player and plain tin once tended.
import { RULES } from "../data/things.js";
import { baked, box, circle, COLORS, ellipse, glow, INK, line, poly, shape, shine } from "./ink.js";

const metal = (tended) => (tended ? COLORS.tin : COLORS.brass);

const CLEAN = { value: 0, stamped: false, washes: 0, flown: false, copied: false };
// What has been done to a minnow shows on it: a tick, a scrubbed shine, little wings, a ghost of itself.
export function minnow(c, x, y, angle, good = CLEAN, size = 1) {
  const { stamped, washes, flown, copied } = good;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size, size);
  baked(c, `minnow${[stamped, washes, flown, copied]}`, 15, (c) => {
    if (copied) shape(c, null, ellipse(3, 3.4, 7, 3.6), 1.4, "#bcd6dc");
    shape(c, washes > 1 ? "#d3a59b" : washes ? "#b27468" : COLORS.red, poly([-4, 0], [-10, -4], [-10, 4]), 1.4);
    if (flown) for (const s of [-1, 1]) shape(c, "#ffffff", poly([2, s * 2], [-4, s * 9.5], [-4, s * 2]), 1.3);
    shape(c, stamped ? (washes ? "#ffffff" : COLORS.cream) : washes ? "#cfe0e2" : "#8aa0a8", ellipse(1, 0, 7, 3.6), 1.4);
    if (stamped) line(c, COLORS.red, 1.5, (c) => (c.moveTo(-1, -0.5), c.lineTo(1, 1.5), c.lineTo(4, -2)));
  });
  c.restore();
}

function shadow(c, r) {
  c.save();
  c.globalAlpha *= 0.3;
  c.fillStyle = "#020c10";
  c.beginPath();
  c.ellipse(5, 9, r * 1.02, r * 0.94, 0, 0, 7);
  c.fill();
  c.restore();
}
function lamps(c, points, tended, tick) {
  for (const [x, y] of points) {
    c.save();
    c.translate(x, y);
    baked(c, `lamp${tended}`, 6, (c) => shape(c, tended ? COLORS.lamp : "#35494d", circle(0, 0, 3), 1.6));
    c.restore();
    if (tended) glow(c, x, y, 13, COLORS.lamp, 0.45 + 0.1 * Math.sin(tick * 0.06 + x));
  }
}
function trayOf(c, thing, x, y, columns) {
  thing.tray.forEach((_, i) => minnow(c, x + (i % columns) * 13, y + Math.floor(i / columns) * 8, -0.15 + ((i * 7) % 5) * 0.07, thing.tray[i], 0.72));
}

const draw = {
  mill(c, thing, tended, tick) {
    baked(c, "mill", 56, (c) => {
      shadow(c, 42);
      shape(c, COLORS.blue, box(-41, -29, 82, 58, 13));
      shape(c, COLORS.cream, box(-37, -25, 17, 50, 7), 1.6);
      c.save();
      c.translate(-28.5, 0);
      minnow(c, 0, -13, -1.57, CLEAN, 0.85);
      minnow(c, 0, 12, -1.57, CLEAN, 0.85);
      c.restore();
      shape(c, "#36505d", circle(15, 0, 25));
      shine(c, (c) => (c.moveTo(-10, -25), c.lineTo(28, -25)));
    });
    line(c, "rgba(7,26,32,.4)", 2, (c) => {
      for (let i = 0; i < 8; i++) {
        const [x, y] = [Math.cos(i * 0.785 + thing.angle * 0.5), Math.sin(i * 0.785 + thing.angle * 0.5)];
        c.moveTo(15 + x * 9, y * 9);
        c.lineTo(15 + x * 20, y * 20);
      }
    });
    const [kx, ky] = [15 + Math.cos(thing.angle) * 20, Math.sin(thing.angle) * 20];
    line(c, INK, 10, (c) => (c.moveTo(15, 0), c.lineTo(kx, ky)));
    line(c, metal(tended), 5.5, (c) => (c.moveTo(15, 0), c.lineTo(kx, ky)));
    shape(c, metal(tended), circle(15, 0, 5));
    shape(c, metal(tended), circle(kx, ky, 9.5));
    shine(c, (c) => c.arc(kx, ky, 6, 3.6, 5));
    lamps(c, [[-41 + 6, 29], [36, 29]], tended, tick);
  },
  stamp(c, thing, tended, tick) {
    baked(c, "stamp", 52, (c) => {
      shadow(c, 38);
      shape(c, COLORS.red, circle(0, 0, 37));
      line(c, COLORS.cream, 2.5, (c) => c.arc(0, 0, 31.5, 0.5, 2.64));
      shape(c, "#5f322c", box(-29, 14, 58, 19, 6), 2);
      shape(c, "#6f3a32", circle(0, -10, 23), 2);
      shape(c, "rgba(7,26,32,.5)", circle(2, -5, 18), 0);
    });
    trayOf(c, thing, -19, 20, 4);
    const down = thing.press ? 1 : 0;
    c.save();
    c.translate(0, -12 + down * 5);
    c.scale(1 - down * 0.1, 1 - down * 0.1);
    baked(c, `button${tended}`, 22, (c) => {
      shape(c, metal(tended), circle(0, 0, 18));
      shape(c, null, circle(0, 0, 12), 1.5, "rgba(7,26,32,.4)");
      line(c, "rgba(7,26,32,.65)", 3, (c) => (c.moveTo(-5, 0), c.lineTo(-1, 4.5), c.lineTo(6, -5)));
      shine(c, (c) => c.arc(0, 0, 14.5, 3.5, 4.7));
    });
    c.restore();
    lamps(c, [[-31, -20], [31, -20]], tended, tick);
  },
  horn(c, thing, tended, tick) {
    const blare = Math.max(0, 1 - thing.rest / 16);
    baked(c, "horn", 58, (c) => {
      shadow(c, 42);
      shape(c, COLORS.cream, box(-40, -14, 80, 44, 14));
      shape(c, COLORS.blue, box(-40, 2, 80, 28, 12), 2);
    });
    // A gramophone flower, seen from the front.
    c.save();
    c.translate(0, -15);
    c.scale(1 + blare * 0.2, 1 + blare * 0.2);
    baked(c, "flower", 30, (c) => {
      shape(c, COLORS.red, (c) => {
        for (let i = 0; i <= 64; i++) {
          const angle = (i / 64) * Math.PI * 2;
          const r = 23.5 + Math.abs(Math.sin(angle * 4)) * 3.5;
          if (i) c.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
          else c.moveTo(r, 0);
        }
        c.closePath();
      });
      for (let i = 0; i < 8; i++) line(c, "rgba(7,26,32,.4)", 1.8, (c) => (c.moveTo(Math.cos(i * 0.785) * 10, Math.sin(i * 0.785) * 10), c.lineTo(Math.cos(i * 0.785) * 22, Math.sin(i * 0.785) * 22)));
      shape(c, null, circle(0, 0, 16), 1.6, COLORS.cream);
      shape(c, "#3a1c18", circle(0, 0, 9), 2);
      shine(c, (c) => c.arc(0, 0, 20, 3.7, 4.6));
    });
    c.restore();
    trayOf(c, thing, -31, 12, 5);
    const angle = thing.pullAngle ?? Math.PI / 2;
    const [px, py] = thing.pull ? [Math.cos(angle) * thing.pull, Math.sin(angle) * thing.pull] : [0, Math.sin(tick * 0.05 + thing.id) * 1.2];
    line(c, INK, 5, (c) => (c.moveTo(0, 6), c.lineTo(px, 18 + py)));
    line(c, COLORS.cream, 2, (c) => (c.moveTo(0, 6), c.lineTo(px, 18 + py)));
    shape(c, null, circle(px, 27 + py, 10), 8);
    shape(c, null, circle(px, 27 + py, 10), 4, metal(tended));
    lamps(c, [[-35, -8], [35, -8]], tended, tick);
  },
  hand(c, thing, tended, tick) {
    baked(c, "hand", 46, (c) => {
      shadow(c, 30);
      shape(c, COLORS.cream, circle(0, 0, 29));
      shape(c, COLORS.blue, (c) => c.arc(0, 0, 29, 1.9, 4.38), 2);
      shape(c, "#36505d", circle(14, 0, 17.5), 2);
    });
    // The spring, as a ring that empties.
    const share = thing.spring / RULES.springMax;
    if (share > 0) line(c, tended ? COLORS.lamp : share < 0.25 ? COLORS.coral : COLORS.cream, 3.5, (c) => c.arc(14, 0, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share));
    c.save();
    c.translate(14, 0);
    c.rotate(thing.angle);
    baked(c, `key${tended}`, 16, (c) => {
      for (const s of [-1, 1]) shape(c, metal(tended), ellipse(s * 7, 0, 6.2, 5), 2.2);
      for (const s of [-1, 1]) shape(c, "#36505d", circle(s * 7.4, 0, 1.8), 1);
      shape(c, metal(tended), circle(0, 0, 3.4), 1.8);
    });
    c.restore();
    lamps(c, [[0, 27]], tended, tick);
  },
  // A tub with a washboard across it.
  laundry(c, thing, tended, tick) {
    baked(c, "laundry", 54, (c) => {
      shadow(c, 38);
      shape(c, COLORS.cream, circle(0, 0, 37));
      shape(c, "#3c6f7c", circle(0, 0, 30.5), 2);
      for (const [x, y, r] of [[-22, 12, 5], [-16, 19, 6], [-24, 3, 3.5], [22, 13, 6], [15, 20, 5], [25, 4, 3.5]]) shape(c, "#dcebea", circle(x, y, r), 1.4);
      shape(c, COLORS.wood, box(-16, -35, 32, 62, 5), 2.2);
      shape(c, "#a9bcbd", box(-12, -29, 24, 46, 3), 1.8);
      for (let y = -24; y < 16; y += 6) line(c, "rgba(7,26,32,.45)", 1.8, (c) => (c.moveTo(-9, y), c.lineTo(9, y)));
      shine(c, (c) => c.arc(0, 0, 34, 3.5, 4.3));
    });
    trayOf(c, thing, -19, 24, 4);
    const [x, y] = [thing.rubX || 0, -4 + (thing.rubY || 0)];
    c.save();
    c.translate(x, y);
    baked(c, `brush${tended}`, 24, (c) => {
      for (let i = -3; i <= 3; i++) line(c, INK, 3, (c) => (c.moveTo(i * 5, 6), c.lineTo(i * 5.6, 13)));
      for (let i = -3; i <= 3; i++) line(c, COLORS.cream, 1.4, (c) => (c.moveTo(i * 5, 6), c.lineTo(i * 5.6, 12)));
      shape(c, metal(tended), box(-20, -9, 40, 17, 8.5));
      // Up and down, the way it's worked.
      line(c, "rgba(7,26,32,.65)", 2.4, (c) => (c.moveTo(-4, -2.5), c.lineTo(0, -6), c.lineTo(4, -2.5), c.moveTo(-4, 2), c.lineTo(0, 5.5), c.lineTo(4, 2)));
      shine(c, (c) => (c.moveTo(-14, -5.5), c.lineTo(-7, -5.5)));
    });
    c.restore();
    const wet = Math.max(0, 1 - thing.rest / 26);
    if (wet && thing.fired) for (let i = 0; i < 4; i++) line(c, "#dcebea", 1.6, (c) => c.arc(x + Math.cos(i * 1.7 + thing.fired) * 24, y + Math.sin(i * 1.7 + thing.fired) * 18 - (1 - wet) * 14, 2 + i * 0.7, 0, 7));
    lamps(c, [[-33, -17], [33, -17]], tended, tick);
  },
  // A springboard on a crate, pointing where it last threw.
  exporter(c, thing, tended, tick) {
    baked(c, "exporter", 54, (c) => {
      shadow(c, 40);
      shape(c, "#8b674c", box(-37, -33, 74, 68, 7));
      for (const y of [-16, 1, 18]) line(c, "rgba(7,26,32,.4)", 2, (c) => (c.moveTo(-35, y), c.lineTo(35, y)));
      // Airmail trim.
      for (let i = 0; i < 9; i++) shape(c, i % 2 ? COLORS.red : COLORS.cream, box(-36 + i * 8, -33, 8, 7, 1), 1);
      shape(c, COLORS.blue, circle(0, 4, 23), 2);
    });
    const angle = thing.aim ? Math.atan2(thing.aim[1], thing.aim[0]) : -Math.PI / 2;
    trayOf(c, thing, -19, 27, 4);
    let [x, y] = [Math.cos(angle) * -6, 4 + Math.sin(angle) * -6];
    if (thing.trail) {
      const [now, from] = [thing.trail.at(-1), [thing.gripX, thing.gripY]];
      const far = Math.min(24, Math.hypot(now[0] - from[0], now[1] - from[1]));
      const way = Math.atan2(now[1] - from[1], now[0] - from[0]);
      [x, y] = [Math.cos(way) * far, 4 + Math.sin(way) * far];
    } else if (thing.rest < 14) [x, y] = [x + Math.cos(angle) * 26 * (1 - thing.rest / 14), y + Math.sin(angle) * 26 * (1 - thing.rest / 14)];
    line(c, INK, 13, (c) => (c.moveTo(-Math.cos(angle) * 20, 4 - Math.sin(angle) * 20), c.lineTo(x, y)));
    line(c, COLORS.cream, 8, (c) => (c.moveTo(-Math.cos(angle) * 20, 4 - Math.sin(angle) * 20), c.lineTo(x, y)));
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    // A paper dart, in brass.
    baked(c, `dart${tended}`, 24, (c) => {
      shape(c, metal(tended), poly([21, 0], [-15, -16], [-8, 0], [-15, 16]), 2.6);
      line(c, "rgba(7,26,32,.55)", 2, (c) => (c.moveTo(18, 0), c.lineTo(-8, 0)));
    });
    c.restore();
    lamps(c, [[-32, 30], [32, 30]], tended, tick);
  },
  // Glass, paper, and a lid that has to be held shut.
  copier(c, thing, tended, tick) {
    baked(c, "copier", 54, (c) => {
      shadow(c, 38);
      shape(c, COLORS.cream, box(-35, -36, 70, 72, 9));
      shape(c, COLORS.blue, box(-35, 18, 70, 18, 7), 2);
      shape(c, "#ffffff", box(12, 20, 17, 21, 1.5), 1.8);
      line(c, "rgba(7,26,32,.5)", 1.4, (c) => (c.moveTo(16, 27), c.lineTo(25, 27), c.moveTo(16, 32), c.lineTo(25, 32)));
      shape(c, "#26454f", box(-29, -31, 58, 46, 4), 2);
    });
    const lit = thing.press && thing.held !== undefined;
    if (lit) {
      const share = (thing.held % RULES.sweep) / RULES.sweep;
      c.globalAlpha *= 0.95;
      shape(c, "#dff6ff", box(-27 + share * 48, -29, 7, 42, 3), 0);
    }
    const sink = thing.press ? 1 : 0;
    c.save();
    c.translate(0, -7 + sink * 2);
    c.scale(1 - sink * 0.07, 1 - sink * 0.07);
    baked(c, `lid${tended}`, 24, (c) => {
      shape(c, metal(tended), box(-19, -17, 38, 34, 6));
      shape(c, null, box(-13, -11, 26, 22, 3), 1.5, "rgba(7,26,32,.4)");
      // Two sheets, one behind the other.
      shape(c, "rgba(7,26,32,.25)", box(-7, -7, 10, 12, 1), 1.8);
      shape(c, metal(tended), box(-2, -4, 10, 12, 1), 1.8);
      shine(c, (c) => (c.moveTo(-14, -13.5), c.lineTo(-2, -13.5)));
    });
    c.restore();
    if (lit) line(c, "#ffffff", 3.5, (c) => c.arc(0, -6, 26, -Math.PI / 2, -Math.PI / 2 + ((thing.held % RULES.sweep) / RULES.sweep) * Math.PI * 2));
    trayOf(c, thing, -29, 27, Math.max(4, Math.ceil(thing.tray.length / 2)));
    lamps(c, [[-31, 10], [31, 10]], tended, tick);
  },
  // The tackle box, lid open. What's next shows in the lid.
  box(c, thing, tended, tick) {
    baked(c, "box", 54, (c) => {
      shadow(c, 40);
      shape(c, COLORS.red, box(-38, -32, 76, 64, 8));
      shape(c, "#5f322c", box(-33, -28, 66, 25, 4), 2);
      shape(c, COLORS.cream, box(-18, -28, 36, 25, 3), 1.8);
      for (const x of [-26, 26]) shape(c, COLORS.wood, box(x - 4, -24, 8, 17, 2), 1.5);
      shape(c, "#36505d", box(-26, 0, 52, 25, 6), 2);
      shine(c, (c) => (c.moveTo(-32, 28), c.lineTo(-8, 28)));
    });
    if (!thing.reachTo) {
      c.save();
      c.translate(0, 11);
      knob(c, tended);
      c.restore();
    }
    lamps(c, [[-32, 25], [32, 25]], tended, tick);
  },
  // A blackboard with a bell in front of it.
  school(c, thing, tended, tick) {
    baked(c, "school", 52, (c) => {
      shadow(c, 38);
      shape(c, COLORS.wood, box(-36, -33, 72, 66, 6));
      shape(c, "#24423a", box(-30, -27, 60, 50, 3), 2);
      // Strokes, chalked up: a turn, a pull, a scrub.
      c.globalAlpha = 0.75;
      line(c, COLORS.cream, 1.8, (c) => (c.moveTo(-14, -16), c.arc(-20, -16, 6, 0, 5.4), c.moveTo(20, -23), c.lineTo(20, -9), c.lineTo(16.5, -13), c.moveTo(20, -9), c.lineTo(23.5, -13)));
      line(c, COLORS.cream, 1.8, (c) => (c.moveTo(-26, 16), c.lineTo(-22, 10), c.lineTo(-18, 16), c.lineTo(-14, 10), c.moveTo(15, 16), c.lineTo(25, 10)));
      c.globalAlpha = 1;
      shape(c, COLORS.cream, box(-9, 27, 13, 4, 2), 1.3);
    });
    const ring = Math.max(0, 1 - thing.rest / 40) * Math.sin(tick * 0.7) * 0.22;
    c.save();
    c.translate((thing.rubX || 0) * 0.35, -20);
    c.rotate(-(thing.rubX || 0) * 0.045 + ring);
    baked(c, `bell${tended}`, 44, (c) => {
      shape(c, null, circle(0, 0, 4), 2.4);
      shape(c, "#36505d", circle(0, 31, 5), 2);
      shape(c, metal(tended), (c) => (c.moveTo(-19, 28), c.quadraticCurveTo(-12, 22, -11, 12), c.quadraticCurveTo(-10, 2, 0, 2), c.quadraticCurveTo(10, 2, 11, 12), c.quadraticCurveTo(12, 22, 19, 28), c.closePath()));
      // Side to side, the way it's worked.
      line(c, "rgba(7,26,32,.65)", 2.4, (c) => (c.moveTo(-4, 13), c.lineTo(-8, 17), c.lineTo(-4, 21), c.moveTo(4, 13), c.lineTo(8, 17), c.lineTo(4, 21)));
      shine(c, (c) => c.arc(0, 13, 7.5, 3.4, 4.5));
    });
    c.restore();
    lamps(c, [[-31, 28], [31, 28]], tended, tick);
  },
  // A drum, a plate that shows what it last copied, and a pen on a long cord.
  ditto(c, thing, tended, tick) {
    baked(c, "ditto", 54, (c) => {
      shadow(c, 40);
      shape(c, COLORS.cream, box(-38, -34, 76, 68, 10));
      shape(c, COLORS.blue, box(-38, 15, 76, 19, 8), 2);
      shape(c, "#26454f", box(-31, -28, 62, 40, 5), 2);
      shape(c, "#ffffff", box(-25, 18, 50, 12, 2), 1.6);
    });
    if (thing.pattern) {
      // The works it knows by heart, as a row of dots on the paper.
      thing.pattern.slice(0, 9).forEach((_, i) => shape(c, COLORS.red, circle(-20 + i * 5, 24, 1.8), 0));
    }
    if (!thing.reachTo) {
      c.save();
      c.translate(0, -5);
      pen(c, tended);
      c.restore();
    }
    lamps(c, [[-32, 5], [32, 5]], tended, tick);
  },
};
// The brass ends of the two things that are pulled right out of their machines.
export function knob(c, tended) {
  baked(c, `knob${tended}`, 24, (c) => {
    shape(c, metal(tended), box(-19, -9, 38, 18, 9));
    // Out, in any direction.
    line(c, "rgba(7,26,32,.65)", 2.4, (c) => (c.moveTo(-10, -3.5), c.lineTo(-13.5, 0), c.lineTo(-10, 3.5), c.moveTo(10, -3.5), c.lineTo(13.5, 0), c.lineTo(10, 3.5), c.moveTo(-3.5, 2), c.lineTo(0, 5.5), c.lineTo(3.5, 2), c.moveTo(-3.5, -2), c.lineTo(0, -5.5), c.lineTo(3.5, -2)));
    shine(c, (c) => (c.moveTo(-13, -5.8), c.lineTo(-6, -5.8)));
  });
}
export function pen(c, tended) {
  baked(c, `pen${tended}`, 26, (c) => {
    c.rotate(0.6);
    shape(c, "#36505d", poly([-4, 12], [4, 12], [0, 20]), 1.8);
    shape(c, metal(tended), box(-7.5, -19, 15, 32, 5));
    line(c, "rgba(7,26,32,.5)", 2, (c) => (c.moveTo(-5, 7), c.lineTo(5, 7)));
    // One thing, twice.
    line(c, "rgba(7,26,32,.65)", 2.2, (c) => (c.moveTo(-3, -11), c.lineTo(3, -11), c.moveTo(-3, -6), c.lineTo(3, -6)));
    shine(c, (c) => (c.moveTo(-4.5, -14), c.lineTo(-4.5, -3)));
  });
}
const still = (kind) => ({ id: 1, kind, angle: -0.7, pull: 0, press: 0, tray: [], rest: 99, spring: 18, x: 0, y: 0 });
// Something that isn't here yet.
export function ghost(c, kind, x, y, size = 1) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  draw[kind](c, still(kind), true, 0);
  c.restore();
}

// A white glove on a springy arm. `grip` closes the fingers.
export function glove(c, x, y, angle, grip) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const tone = "#fbf5e6";
  baked(c, `glove${grip}`, 26, (c) => {
    const reach = grip ? 7 : 14;
    for (let i = 0; i < 4; i++) {
      const fy = -9 + i * 6;
      shape(c, tone, box(1, fy - 3.4, reach + (i === 1 || i === 2 ? 3 : 0), 6.8, 3.4), 2);
    }
    shape(c, tone, (c) => c.ellipse(1, 12, 4, 7.5, grip ? 1.1 : 0.5, 0, 7), 2);
    shape(c, tone, box(-12, -11.5, 18, 23, 8), 2);
    shape(c, tone, box(-17, -9.5, 7, 19, 3.5), 2);
    for (const s of [-4, 0, 4]) line(c, "rgba(7,26,32,.55)", 1.3, (c) => (c.moveTo(-6, s), c.lineTo(0, s)));
  });
  c.restore();
}

export function arm(c, hand, tick) {
  const [x, y] = [hand.hx, hand.hy];
  const [dx, dy] = [x - hand.x, y - hand.y];
  const long = Math.hypot(dx, dy);
  const angle = long > 24 ? Math.atan2(dy, dx) : Math.PI * 0.92;
  const bend = Math.min(16, long * 0.14);
  const mid = [(hand.x + x) / 2 - Math.sin(angle) * bend, (hand.y + y) / 2 + Math.cos(angle) * bend];
  if (long > 26) {
    const path = (c) => (c.moveTo(hand.x - 8, hand.y), c.quadraticCurveTo(mid[0], mid[1], x - Math.cos(angle) * 14, y - Math.sin(angle) * 14));
    line(c, INK, 10, path);
    line(c, "#c8bd9f", 6, path);
    c.setLineDash([2.5, 5]);
    line(c, "rgba(7,26,32,.5)", 6, path);
    c.setLineDash([]);
  }
  const asleep = !hand.tape || hand.spring <= 0;
  glove(c, x, y + (asleep ? Math.sin(tick * 0.04 + hand.id) * 1.2 : 0), angle, Boolean(hand.gripping || hand.fishing || hand.onLamp));
  if (!hand.tape) {
    // A blank hand wants to be shown something.
    line(c, COLORS.brass, 2.5, (c) => c.arc(x, y, 23 + Math.sin(tick * 0.09) * 1.5, 0, 7));
  }
}

export function drawThing(c, thing, tended, tick) {
  const fidget = tended ? 0 : Math.sin(tick * 0.5 + thing.id * 2) * 0.016 * Math.max(0, Math.sin(tick * 0.03 + thing.id) * 3 - 2);
  const drop = thing.arrive > 0 ? thing.arrive / 50 : 0;
  c.save();
  c.translate(thing.x, thing.y + Math.sin(tick * 0.035 + thing.id * 1.7) * 1.6 - drop * drop * 260);
  c.rotate(Math.sin(tick * 0.021 + thing.id) * 0.025 + fidget * 3);
  c.scale(1 + drop * 0.25, 1 + drop * 0.25);
  draw[thing.kind](c, thing, tended, tick);
  c.restore();
}

// A picture for the tackle box.
export function portrait(canvas, kind) {
  const c = canvas.getContext("2d");
  c.clearRect(0, 0, canvas.width, canvas.height);
  const size = canvas.width / 100;
  c.save();
  c.scale(size, size);
  c.translate(50, 50);
  draw[kind](c, still(kind), false, 0);
  if (kind === "hand") glove(c, -20, 2, Math.PI * 0.92, false);
  c.restore();
}

// A finished works as it looks from above the water: the same tin, gone dim and green.
export function sunkenPicture(works) {
  const size = 320;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d");
  const reach = Math.max(...works.things.map((thing) => Math.hypot(thing.x, thing.y) + 50));
  const scale = size / 2 / reach;
  c.translate(size / 2, size / 2);
  c.scale(scale, scale);
  for (const thing of works.things) {
    c.save();
    c.translate(thing.x, thing.y);
    draw[thing.kind](c, { angle: thing.id, pull: 0, press: 0, tray: [], rest: 99, spring: RULES.springMax, ...thing }, true, 0);
    c.restore();
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "source-atop";
  c.globalAlpha = 0.62;
  c.fillStyle = "#123d44";
  c.fillRect(0, 0, size, size);
  return { canvas, reach };
}
