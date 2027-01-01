// Turns fingers, the mouse and the keyboard into one list of pointers for the game.
// With the keyboard, a stand-in finger works whatever has the focus.
import { THINGS } from "./data/things.js";
import { nudge, readyGroups } from "./sim/game.js";
import { find, handleOf, inReach } from "./sim/works.js";
import { HOME, WATER } from "./sim/fishing.js";
import { toWorld } from "./render/view.js";
import { clamp } from "./sim/rng.js";

export function createInput(canvas, view, hooks) {
  const input = { touches: [], presses: 0, keys: new Set(), focus: null, aim: { x: 200, y: 300 }, keyboard: false, work: 0, working: false, lastX: null };
  const place = (event) => {
    const box = canvas.getBoundingClientRect();
    return toWorld(view, event.clientX - box.left, event.clientY - box.top);
  };
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button > 0) return;
    event.preventDefault();
    hooks.wake();
    input.keyboard = false;
    input.focus = null;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone, which is fine.
    }
    // Each press gets its own id, so lifting and pressing again between two ticks still counts as two.
    input.touches.push({ id: `press${input.presses++}`, pointer: event.pointerId, ...place(event), fresh: true });
  });
  const current = (event) => input.touches.findLast((touch) => touch.pointer === event.pointerId && !touch.ended);
  canvas.addEventListener("pointermove", (event) => {
    const touch = current(event);
    if (touch) Object.assign(touch, place(event));
  });
  const end = (event) => {
    const touch = current(event);
    if (touch) touch.ended = true;
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", (event) => {
    const touch = current(event);
    if (touch) touch.ended = touch.cancelled = true;
  });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    hooks.wake();
    if (hooks.key(event)) return void event.preventDefault();
    if (["Space", "Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter"].includes(event.code)) event.preventDefault();
    input.keyboard = true;
    input.keys.add(event.code);
    if (event.code === "Tab") cycle(input, hooks.game(), event.shiftKey ? -1 : 1);
    if (event.code === "Escape") input.focus = null;
  });
  addEventListener("keyup", (event) => input.keys.delete(event.code));
  addEventListener("blur", () => {
    input.keys.clear();
    for (const touch of input.touches) touch.ended = touch.cancelled = true;
  });
  return input;
}

// Everything the keyboard can rest on, in reading order.
function places(game) {
  const { works, lesson } = game;
  const list = [];
  const teacher = lesson && find(works, lesson.hand);
  for (const thing of works.things) {
    if (teacher && !inReach(teacher, thing)) continue;
    const handle = handleOf(thing);
    if (thing.kind === "hand" && !lesson) list.push({ id: thing.id, part: "glove", x: thing.x - 20, y: thing.y, r: 17 });
    list.push({ id: thing.id, part: "handle", ...handle });
  }
  if (!lesson) for (const group of readyGroups(game)) list.push({ id: `lamp${group.key}`, part: "lamp", ...group.lamp, r: 24 });
  return list.sort((a, b) => Math.round(a.y / 60) - Math.round(b.y / 60) || a.x - b.x);
}
const same = (focus) => (place) => focus && place.id === focus.id && place.part === focus.part;
function cycle(input, game, step) {
  const list = places(game);
  const at = list.findIndex(same(input.focus));
  const next = input.focus ? at + step : step > 0 ? 0 : list.length - 1;
  input.focus = list[next] || null;
  // Still choosing, so the lesson shouldn't end.
  if (game.lesson) game.lesson.idle = Math.min(game.lesson.idle, 30);
}
export const focusPlace = (input, game) => (input.focus && places(game).find(same(input.focus))) || null;

export function readPointers(input, game) {
  const pointers = [];
  for (const touch of input.touches) {
    const down = touch.fresh || !touch.ended;
    touch.fresh = false;
    pointers.push({ id: touch.id, x: touch.x, y: touch.y, down, cancelled: touch.cancelled });
    touch.done = !down;
  }
  input.touches = input.touches.filter((touch) => !touch.done);
  const { keys, aim } = input;
  const { rod } = game.fishing;
  const press = keys.has("Space") || keys.has("Enter");
  const across = (keys.has("ArrowRight") || keys.has("KeyD") ? 1 : 0) - (keys.has("ArrowLeft") || keys.has("KeyA") ? 1 : 0);
  const along = (keys.has("ArrowDown") || keys.has("KeyS") ? 1 : 0) - (keys.has("ArrowUp") || keys.has("KeyW") ? 1 : 0);
  const focus = rod.state === "fight" ? null : focusPlace(input, game);
  if (focus && (across || along) && !press && typeof focus.id === "number") nudge(game, focus.id, across * 3, along * 3);
  if (!focus && rod.state !== "fight") {
    aim.x = clamp(aim.x + across * 4.2, WATER.left, WATER.right);
    aim.y = clamp(aim.y + along * 4.2, WATER.top, WATER.bottom - 30);
  }
  if (press && !input.working) input.work = 0;
  if (press) {
    let { x, y } = aim;
    if (rod.state === "fight") [x, y] = [HOME.x + across * 130, 400];
    else if (focus) {
      [x, y] = [focus.x, focus.y];
      const type = focus.part === "handle" && THINGS[find(game.works, focus.id)?.kind]?.handle.type;
      if (type === "crank" || type === "key") {
        const angle = (input.work * Math.PI * 2) / 36;
        const r = type === "key" ? 12 : 20;
        [x, y] = [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
      } else if (type === "pull") y += Math.min(58, input.work * 3);
    }
    input.work++;
    input.last = { x, y };
    pointers.push({ id: "keys", x, y, down: true });
  } else if (input.working) pointers.push({ id: "keys", ...input.last, down: false });
  input.working = press;
  return pointers;
}
