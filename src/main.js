import { play, reel, setMuted, sleep, wake } from "./audio.js";
import { createInput, focusPlace, readPointers } from "./input.js";
import { createView, draw, feed, resize, tickView } from "./render/view.js";
import { forget, load, pack, rememberMuted, store, unpack, wasMuted } from "./save.js";
import { checkpoint } from "./sim/checkpoints.js";
import { lampHand } from "./sim/crew.js";
import { coverage, createGame, sunkRate, tickGame } from "./sim/game.js";
import { isTended, keptShare, links } from "./sim/works.js";
import { createUi, drawUi, greet, keyed, learnTips, showMuted } from "./ui.js";

const TICK = 1000 / 60;
const query = new URLSearchParams(location.search);
const harness = query.has("harness");
const canvas = document.getElementById("pond");
const view = createView(canvas);
let game = createGame(harness ? Number(query.get("seed") || 1) : (Math.random() * 2 ** 32) >>> 0);
let muted = false;
let resetting = false;

const mute = () => {
  muted = !muted;
  setMuted(muted);
  showMuted(muted);
  rememberMuted(muted);
};
const ui = createUi({
  game: () => game,
  mute,
  reset() {
    resetting = true;
    forget();
    location.reload();
  },
});
const input = createInput(canvas, view, { wake, game: () => game, key: (event) => keyed(ui, event) });

function earnAway(seconds) {
  const amount = sunkRate(game) * seconds;
  game.money += amount;
  game.earned.sunk += amount;
  return amount;
}
if (!harness) {
  if (wasMuted()) mute();
  const saved = load();
  if (saved) {
    game = saved.game;
    const amount = earnAway(saved.away);
    if (amount > 0 && saved.away > 60) greet(amount);
  }
}

function tick() {
  const pointers = readPointers(input, game);
  view.finger = pointers.find((pointer) => pointer.down) || null;
  tickGame(game, pointers);
  learnTips(game);
  feed(view, game);
  tickView(view, game);
  if (!harness || game.events.length) play(game.events);
  // A tick in the fingertip, where the phone can do it and has been touched before.
  if (navigator.userActivation?.hasBeenActive && game.events.some((event) => event.type === "picked")) navigator.vibrate?.(12);
  reel(game.fishing.rod, game.tick);
}
function render() {
  view.focus = input.keyboard ? focusPlace(input, game) : null;
  view.cursor = input.keyboard && !input.focus ? input.aim : null;
  view.throwAt = input.keyboard ? input.throwAt : null;
  draw(view, game);
  drawUi(ui, game, input.keyboard, input.finger);
}

// Fill the pond before the first frame.
if (!game.tick) tickGame(game, []);
resize(view);
addEventListener("resize", () => (resize(view), render()));

if (harness) {
  document.documentElement.classList.add("still");
  const log = [];
  window.__harness = {
    step(frames) {
      for (let i = 0; i < frames; i++) {
        tick();
        for (const event of game.events) if (!["ratchet", "trayed", "wound", "milled", "sold", "stamped", "washed", "landed"].includes(event.type)) log.push({ tick: game.tick, ...event });
        log.splice(0, Math.max(0, log.length - 14));
      }
      render();
    },
    draw: render,
    goto(name) {
      game = checkpoint(name, game.seed);
      render();
    },
    load(text) {
      game = unpack(text).game;
      render();
    },
    reload() {
      game = unpack(pack(game)).game;
      render();
    },
    state() {
      const { fishing, works } = game;
      const { rod } = fishing;
      const round = (n) => Math.round(n * 100) / 100;
      return {
        tick: game.tick,
        scene: ui.panel || (game.lesson ? "lesson" : "pond"),
        money: round(game.money),
        moneyText: document.getElementById("money").textContent,
        rate: document.getElementById("rate").textContent,
        hint: document.getElementById("hint").textContent,
        multiplier: works.multiplier,
        earned: Object.fromEntries(Object.entries(game.earned).map(([key, value]) => [key, round(value)])),
        rod: { state: rod.state, by: typeof rod.by === "number" ? `hand ${rod.by}` : "player", x: round(rod.x / 1), y: round(rod.y), tension: round(rod.tension), strain: round(rod.strain) },
        screen: { scale: round(view.scale), x: round(view.x), y: round(view.y) },
        fish: fishing.fish.map((fish) => ({ kind: fish.kind, cm: fish.cm, x: Math.round(fish.x), y: Math.round(fish.y), mode: fish.mode })),
        caught: fishing.caught,
        lost: fishing.lost,
        things: works.things.map((thing) => ({
          id: thing.id,
          kind: thing.kind,
          x: Math.round(thing.x),
          y: Math.round(thing.y),
          needsYou: !isTended(works, thing),
          tray: thing.tray.length,
          ...(thing.note && { says: thing.note }),
          ...(thing.lap && { piecesLeft: thing.lap.parts.length - thing.lap.next }),
          ...(thing.pattern && { copies: thing.pattern.length }),
          ...(thing.kind === "hand" && { taught: thing.tape?.rod ? "rod" : thing.tape ? thing.tape.touches.map((touch) => (touch.target === "lamp" ? "lamp" : `${works.things.find((one) => one.id === touch.target)?.kind ?? "gone"}${touch.target}`)).join(" ") : false, spring: round(thing.spring), kept: round(keptShare(works, thing)) }),
        })),
        ready: game.groups.filter((group) => group.ready).map((group) => ({ lampX: Math.round(group.lamp.x), lampY: Math.round(group.lamp.y), parts: group.things.length, heldBy: lampHand(game, group)?.id ?? null, kept: Boolean(group.kept) })),
        links: links(works).map(({ from, to, flies }) => `${from.kind}${from.id} ${flies ? "throws to" : "to"} ${to.kind}${to.id}`),
        covered: Math.round(coverage(game) * 100) / 100,
        sunk: game.sunk.map(({ parts, rate, things }) => ({ parts, rate: round(rate), made: things.map((thing) => thing.kind).sort().join(" ") })),
        recentEvents: log.map(({ tick, type }) => `${tick} ${type}`),
      };
    },
  };
  render();
} else {
  let last = performance.now();
  let owed = 0;
  let slow = 16;
  const loop = (now) => {
    const passed = now - last;
    last = now;
    // A phone that can't keep up gets a softer picture before it gets a slower game.
    if (passed < 200) slow += (passed - slow) * 0.03;
    if (slow > 27 && view.ratio > 1) {
      view.sharp = Math.max(1, view.ratio - 0.35);
      slow = 16;
      resize(view);
    }
    // After a long pause, pay what the sunken works earned instead of replaying it.
    if (passed > 2000) earnAway(passed / 1000);
    owed = Math.min(owed + Math.min(passed, 2000), TICK * 5);
    while (owed >= TICK) {
      tick();
      owed -= TICK;
    }
    render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  const keep = () => resetting || store(game);
  setInterval(keep, 8000);
  addEventListener("pagehide", keep);
  document.addEventListener("visibilitychange", () => {
    sleep(document.hidden);
    if (document.hidden) keep();
  });
}
