// The address is shared with other games, so the key carries this one's name.
import { createGame, multiplierOf } from "./sim/game.js";

const KEY = "light-work/save";
const VERSION = 1;
const AWAY_LIMIT = 12 * 60 * 60;

export function pack(game) {
  const { pointers, events, queued, groups, lesson, ...rest } = game;
  return JSON.stringify({ version: VERSION, at: Date.now(), game: rest });
}
export function unpack(text) {
  const saved = JSON.parse(text);
  if (saved.version !== VERSION) return null;
  const game = { ...createGame(1), ...saved.game, pointers: {}, events: [], queued: [], groups: [], lesson: null };
  game.works.events = [];
  game.works.multiplier = multiplierOf(game);
  for (const thing of game.works.things) {
    Object.assign(thing, { holder: null, dragged: false, pull: 0, press: 0 });
    if (thing.kind === "hand") {
      thing.gripping = null;
      if (thing.pausedTape) ((thing.tape = thing.pausedTape), delete thing.pausedTape);
    }
  }
  // A cast or a fight isn't worth resuming halfway.
  Object.assign(game.fishing.rod, { state: "idle", fish: null, pressing: false, next: null, tension: 0, strain: 0, lean: 0 });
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
