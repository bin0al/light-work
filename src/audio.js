// All sound is made here, from oscillators and noise. Starts on the first touch.
let audio = null;
let muted = false;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const note = (step, base = 262) => base * 2 ** (SCALE[((step % SCALE.length) + SCALE.length) % SCALE.length] / 12);

export function wake() {
  if (audio) return void (audio.context.state === "suspended" && audio.context.resume());
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  const context = new Context();
  const out = context.createGain();
  out.gain.value = muted ? 0 : 0.55;
  const limit = context.createDynamicsCompressor();
  out.connect(limit).connect(context.destination);
  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  audio = { context, out, noise, last: {} };
  ambience();
}
export function setMuted(value) {
  muted = value;
  if (audio) audio.out.gain.setTargetAtTime(muted ? 0 : 0.55, audio.context.currentTime, 0.03);
}
export function sleep(away) {
  if (audio) away ? audio.context.suspend() : audio.context.resume();
}

function tone(from, { to = from, long = 0.15, loud = 0.2, type = "sine", wait = 0, attack = 0.004, cut = 0 } = {}) {
  const { context, out } = audio;
  const at = context.currentTime + wait;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + long);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(loud, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
  let end = osc;
  if (cut) {
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cut;
    end = osc.connect(filter);
  }
  end.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + long + 0.02);
}
function hiss(frequency, { long = 0.1, loud = 0.15, q = 1, wait = 0, to = frequency, type = "bandpass" } = {}) {
  const { context, out, noise } = audio;
  const at = context.currentTime + wait;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = noise;
  source.loop = true;
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(frequency, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + long);
  gain.gain.setValueAtTime(loud, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
  source.connect(filter).connect(gain).connect(out);
  source.start(at, Math.random() * 0.5);
  source.stop(at + long + 0.02);
}
const pluck = (step, options) => tone(note(step, options?.base ?? 262), { long: 0.5, loud: 0.13, type: "triangle", ...options });

function ambience() {
  const cricket = () => {
    if (audio.context.state === "running" && !muted) {
      const pitch = 3900 + Math.random() * 500;
      for (let i = 0; i < 3 + Math.random() * 3; i++) tone(pitch, { long: 0.035, loud: 0.011, wait: i * 0.06 });
    }
    setTimeout(cricket, 900 + Math.random() * 2600);
  };
  let step = 4;
  const music = () => {
    if (audio.context.state === "running" && !muted) {
      step = Math.max(0, Math.min(8, step + Math.round((Math.random() - 0.5) * 5)));
      pluck(step, { base: 196, long: 2.4, loud: 0.045 });
      if (Math.random() < 0.35) pluck(step + 2, { base: 196, long: 2.2, loud: 0.03, wait: 0.28 });
    }
    setTimeout(music, 1500 + Math.random() * 3200);
  };
  cricket();
  music();
}

const sounds = {
  cast: () => hiss(700, { to: 2600, long: 0.22, loud: 0.12, q: 2 }),
  plop: () => (tone(520, { to: 150, long: 0.14, loud: 0.3 }), hiss(1400, { long: 0.16, loud: 0.06 })),
  clonk: () => (tone(900, { to: 700, long: 0.09, loud: 0.12, type: "square", cut: 2200 }), tone(1480, { long: 0.16, loud: 0.05 })),
  nibble: () => tone(620, { to: 480, long: 0.06, loud: 0.16 }),
  twitch: () => tone(400, { to: 640, long: 0.08, loud: 0.13 }),
  bite: () => (tone(330, { to: 70, long: 0.24, loud: 0.45 }), pluck(7, { loud: 0.16, long: 0.3 }), hiss(900, { long: 0.14, loud: 0.12 })),
  hooked: () => (tone(160, { to: 60, long: 0.2, loud: 0.45 }), hiss(2400, { to: 5200, long: 0.2, loud: 0.14, q: 3 }), pluck(5, { loud: 0.14 }), pluck(8, { loud: 0.14, wait: 0.06 })),
  run: (e) => hiss(1900, { to: 800, long: 0.3 * (0.6 + e.strength), loud: 0.08, q: 4 }),
  leap: () => hiss(700, { to: 2400, long: 0.25, loud: 0.16 }),
  splash: (e) => hiss(1100, { to: 350, long: 0.25 + e.cm * 0.004, loud: 0.26, q: 0.6 }),
  lifted: (e) => (hiss(1300, { to: 400, long: 0.35 + e.cm * 0.004, loud: 0.28, q: 0.6 }), tone(240, { to: 720, long: 0.3, loud: 0.1 })),
  caught: (e) => {
    tone(140, { to: 80, long: 0.12, loud: 0.3 });
    const notes = e.first ? [0, 2, 4, 5, 7, 9] : e.record ? [2, 4, 5, 7] : [2, 4, 5];
    notes.forEach((step, i) => pluck(step, { base: 330, wait: 0.05 + i * 0.075, loud: 0.15, long: 0.55 }));
  },
  snapped: () => (tone(1500, { to: 200, long: 0.16, loud: 0.18, type: "triangle" }), tone(220, { to: 150, long: 0.4, loud: 0.1, wait: 0.12 })),
  missed: () => tone(300, { to: 190, long: 0.22, loud: 0.1 }),
  retrieve: () => tone(1900, { long: 0.02, loud: 0.04, type: "square" }),
  ratchet: (e) => tone(e.key ? 2300 : 1250, { long: 0.022, loud: e.who === "player" ? 0.055 : 0.014, type: "square", cut: 3400 }),
  milled: (e) => (tone(190, { to: 130, long: 0.07, loud: quiet(e, 0.22) }), tone(1750, { long: 0.1, loud: quiet(e, 0.04) })),
  stamped: (e) => (tone(130, { to: 55, long: 0.13, loud: quiet(e, 0.5) }), hiss(500, { long: 0.07, loud: quiet(e, 0.2) })),
  washed: (e) => (hiss(2600, { to: 1500, long: 0.09, loud: quiet(e, 0.16), q: 1.4 }), e.count && tone(1300, { to: 1900, long: 0.05, loud: quiet(e, 0.07) })),
  flung: (e) => (tone(150, { to: 420, long: 0.13, loud: quiet(e, 0.3), type: "triangle" }), hiss(900, { to: 3200, long: 0.3, loud: quiet(e, 0.13), q: 2 })),
  landed: (e) => e.wet ? sounds.plop() : tone(760, { to: 1050, long: 0.05, loud: 0.05, type: "square", cut: 2400 }),
  copied: (e) => (tone(520, { to: 980, long: 0.3, loud: quiet(e, 0.05), type: "sawtooth", cut: 1500, attack: 0.05 }), tone(2100, { long: 0.14, loud: quiet(e, 0.06), wait: 0.26 })),
  picked: () => (pluck(3, { base: 330, long: 0.2 }), tone(520, { to: 700, long: 0.09, loud: 0.08, type: "triangle" })),
  tookrod: () => pluck(5, { base: 330, long: 0.3 }),
  trayed: () => tone(980, { to: 1250, long: 0.04, loud: 0.022 }),
  cocked: () => tone(700, { to: 1000, long: 0.06, loud: 0.12, type: "square", cut: 2500 }),
  tooted: (e) => {
    const low = e.count ? 175 + e.count * 9 : 120;
    for (const off of [1, 1.012, 1.5]) tone(low * off, { to: low * off * 0.93, long: e.count ? 0.34 : 0.15, loud: quiet(e, 0.1), type: "sawtooth", cut: 1300, attack: 0.02 });
  },
  sold: (e) => {
    const loud = Math.min(0.09, 0.04 + e.count * 0.006);
    for (let i = 0; i < Math.min(6, 1 + e.count / 2); i++) tone(note(5 + i, 523), { long: 0.16, loud, type: "triangle", wait: i * 0.04 });
  },
  wound: (e) => tone(1500, { to: 1900, long: 0.03, loud: quiet(e, 0.06), type: "square", cut: 3000 }),
  rundown: () => [0, 1, 2].forEach((i) => tone(700 - i * 130, { to: 560 - i * 130, long: 0.1, loud: 0.07, wait: i * 0.12 })),
  bought: () => (pluck(4, { base: 330 }), pluck(7, { base: 330, wait: 0.08 }), sounds.splash({ cm: 20 })),
  rung: (e) => [1, 2.76, 5.4].forEach((over, i) => tone(880 * over, { long: 0.7 - i * 0.18, loud: quiet(e, 0.14 / (i + 1)) })),
  schooled: () => [3, 5, 7].forEach((step, i) => pluck(step, { base: 523, wait: 0.5 + i * 0.07, long: 0.3, loud: 0.07 })),
  dittoed: () => [0, 2, 4, 0, 2, 4].forEach((step, i) => pluck(step, { base: 392, wait: i * 0.09 + (i > 2 ? 0.08 : 0), long: 0.3 })),
  refused: (e) => e.who === "player" && tone(240, { to: 170, long: 0.14, loud: 0.12, type: "triangle" }),
  kept: () => tone(520, { to: 700, long: 0.1, loud: 0.12, type: "triangle" }),
  unkept: () => tone(700, { to: 480, long: 0.1, loud: 0.12, type: "triangle" }),
  putback: () => (tone(300, { to: 180, long: 0.12, loud: 0.22 }), pluck(3, { base: 330, wait: 0.07, long: 0.3 })),
  pushing: () => tone(196, { to: 110, long: 0.9, loud: 0.12, type: "triangle", attack: 0.05 }),
  cat: () => (tone(420, { to: 640, long: 0.16, loud: 0.1, type: "triangle", attack: 0.03 }), [0, 1, 2, 3, 4, 5].forEach((i) => tone(74, { to: 62, long: 0.07, loud: 0.12, type: "triangle", wait: 0.22 + i * 0.085 }))),
  knock: () => tone(840, { to: 760, long: 0.12, loud: 0.12, type: "triangle" }),
  lesson: () => pluck(3, { base: 392, long: 0.35 }),
  learned: () => [3, 5, 7].forEach((step, i) => pluck(step, { base: 392, wait: i * 0.07, long: 0.4 })),
  unlearned: () => pluck(1, { base: 262, long: 0.25 }),
  toofar: () => sounds.ownkey(),
  ownkey: () => tone(260, { to: 200, long: 0.12, loud: 0.1, type: "triangle" }),
  ready: () => [0, 4, 7, 9].forEach((step, i) => pluck(step, { base: 392, wait: i * 0.11, long: 1.2, loud: 0.1 })),
  sank: () => {
    tone(330, { to: 44, long: 2.6, loud: 0.3 });
    hiss(700, { to: 110, long: 2.4, loud: 0.2, q: 0.7 });
    [0, 2, 4, 7, 9].forEach((step, i) => pluck(step, { base: 131, wait: 0.35 + i * 0.16, long: 3.2, loud: 0.13 }));
    for (let i = 0; i < 9; i++) tone(260 + Math.random() * 500, { to: 700 + Math.random() * 500, long: 0.07, loud: 0.05, wait: 0.5 + Math.random() * 1.7 });
  },
};
const quiet = (event, loud) => (event.who === "player" ? loud : loud * 0.28);
// The shortest gap between two of the same sound, so a busy pond never becomes a roar.
const GAPS = { ratchet: 0.03, trayed: 0.07, sold: 0.09, milled: 0.05, stamped: 0.05, wound: 0.05, tooted: 0.08, washed: 0.06, landed: 0.07, copied: 0.1, flung: 0.1, bought: 0.1, rung: 0.12 };

export function play(events) {
  if (!audio || audio.context.state !== "running" || muted) return;
  const now = audio.context.currentTime;
  for (const event of events) {
    const sound = sounds[event.type];
    if (!sound || now - (audio.last[event.type] ?? -1) < (GAPS[event.type] || 0)) continue;
    audio.last[event.type] = now;
    sound(event);
  }
}
// The reel, and the line creaking as it nears its limit.
export function reel(rod, tick) {
  if (!audio || audio.context.state !== "running" || muted || rod.state !== "fight") return;
  if (rod.pressing && tick % 5 === 0) tone(1500 - rod.tension * 500, { long: 0.02, loud: 0.05, type: "square", cut: 3800 });
  if (!rod.pressing && tick % 3 === 0) tone(2300, { long: 0.014, loud: 0.028, type: "square", cut: 4200 });
  if (rod.tension > 0.85 && tick % 7 === 0) tone(300 + rod.tension * 320, { to: 330 + rod.tension * 360, long: 0.09, loud: 0.07, type: "triangle" });
}
