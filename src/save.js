// The address is shared with other games, so the key carries this one's name.
import { createGame, multiplierOf } from "./sim/game.js";
import { plain } from "./sim/works.js";

const KEY = "light-work/save";
// 1: a waiting minnow was only its price. 2: it also carries what has been done to it.
const VERSION = 2;
const AWAY_LIMIT = 12 * 60 * 60;

export function pack(game) {
  const { pointers, events, queued, groups, lesson, push, carry, ...rest } = game;
  return JSON.stringify({ version: VERSION, at: Date.now(), game: rest });
}
export function unpack(text) {
  const saved = JSON.parse(text);
  if (!(saved.version >= 1 && saved.version <= VERSION)) return null;
  const game = { ...createGame(1), ...saved.game, pointers: {}, events: [], queued: [], groups: [], lesson: null, push: null, carry: null };
  game.works.events = [];
  game.works.orders = [];
  game.works.multiplier = multiplierOf(game);
  game.works.goods = game.works.goods.map((good) => ({ ...plain(good.value), ...good }));
  for (const thing of game.works.things) {
    if (thing.glide) Object.assign(thing, thing.glide);
    Object.assign(thing, { glide: null, holder: null, dragged: false, boxed: false, lifting: 0, pull: 0, press: 0, trail: null, reachTo: null, held: 0, flashes: 0, rubX: 0, rubY: 0 });
    thing.tray = thing.tray.map((good) => (typeof good === "number" ? { ...plain(good), stamped: thing.kind === "horn" } : good));
    if (thing.kind === "hand") {
      thing.gripping = null;
      thing.fishing = false;
      thing.lamp = thing.onLamp = null;
      if (thing.pausedTape) ((thing.tape = thing.pausedTape), delete thing.pausedTape);
      // Saves from the first day didn't record what each touch achieved.
      if (thing.tape) thing.tape.worked ||= Object.fromEntries(thing.tape.touches.map((touch) => [touch.target, true]));
    }
  }
  // A cast or a fight isn't worth resuming halfway.
  Object.assign(game.fishing.rod, { state: "idle", fish: null, pressing: false, next: null, tension: 0, strain: 0, lean: 0, by: null });
  for (const fish of game.fishing.fish) if (fish.mode !== "roam") fish.mode = "roam";
  return { game, away: Math.min(AWAY_LIMIT, Math.max(0, (Date.now() - saved.at) / 1000)) };
}
export function store(game) {
  try {
    localStorage.setItem(KEY, pack(game));
  } catch {
    // Storage is full or blocked. The game still plays.
  }
}
export function load() {
  try {
    const text = localStorage.getItem(KEY);
    return text ? unpack(text) : null;
  } catch {
    return null;
  }
}
export const forget = () => localStorage.removeItem(KEY);

// Kept apart from the game, so starting over doesn't turn the sound back on.
export function rememberMuted(muted) {
  try {
    localStorage.setItem("light-work/muted", muted ? "yes" : "");
  } catch {
    // Nothing depends on it.
  }
}
export function wasMuted() {
  try {
    return localStorage.getItem("light-work/muted") === "yes";
  } catch {
    return false;
  }
}
