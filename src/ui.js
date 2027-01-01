// The HTML layer: money, hints, the tackle box and the journal.
import { FISH } from "./data/fish.js";
import { RULES, THINGS } from "./data/things.js";
import { money } from "./format.js";
import { fishFromSide } from "./render/fish.js";
import { portrait } from "./render/things.js";
import { handOnRod } from "./sim/rodhand.js";
import { holdsLamps, inReach, rodInReach } from "./sim/works.js";
import { lampHand } from "./sim/crew.js";
import { buy, hasRoom, readyGroups, shopList, sunkRate } from "./sim/game.js";

const $ = (id) => document.getElementById(id);

export function createUi(hooks) {
  const ui = { panel: null, chosen: null, drawn: "", hooks, keyboard: false, shown: {} };
  $("box").onclick = () => toggle(ui, "shop");
  $("book").onclick = () => toggle(ui, "journal");
  $("sound").onclick = () => hooks.mute();
  $("reset").onclick = () => {
    const button = $("reset");
    if (button.dataset.sure) return hooks.reset();
    button.dataset.sure = "yes";
    button.textContent = "Lose everything? Tap again";
  };
  for (const panel of document.querySelectorAll(".panel .close")) panel.onclick = () => toggle(ui, null);
  $("buy").onclick = () => purchase(ui);
  return ui;
}

export function toggle(ui, name) {
  ui.panel = ui.panel === name ? null : name;
  ui.drawn = "";
  ui.chosen = null;
  $("shop").hidden = ui.panel !== "shop";
  $("journal").hidden = ui.panel !== "journal";
  document.body.classList.toggle("open", Boolean(ui.panel));
  $("reset").textContent = "Start over";
  delete $("reset").dataset.sure;
  if (ui.panel === "journal") drawJournal(ui.hooks.game());
}

function purchase(ui) {
  const game = ui.hooks.game();
  if (!ui.chosen || !buy(game, ui.chosen)) return;
  ui.last = ui.chosen;
  ui.drawn = "";
  // Step aside so the new thing can be seen arriving.
  toggle(ui, null);
}

// Returns true if the key was for a panel.
export function keyed(ui, event) {
  const { code } = event;
  if (code === "KeyB") return !$("box").hidden && toggle(ui, "shop"), true;
  if (code === "KeyJ") return toggle(ui, "journal"), true;
  if (code === "KeyM") return ui.hooks.mute(), true;
  if (!ui.panel) return false;
  if (code === "Escape") return toggle(ui, null), true;
  if (ui.panel === "shop") {
    const list = shopList(ui.hooks.game());
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: list.length > 4 ? 2 : 1, ArrowUp: list.length > 4 ? -2 : -1 }[code] || 0;
    if (step && list.length) {
      const at = list.findIndex((entry) => entry.kind === ui.chosen);
      ui.chosen = list[(at + step + list.length) % list.length].kind;
      ui.drawn = "";
      return true;
    }
    if (code === "Enter" || code === "Space") return event.repeat || purchase(ui), true;
  }
  if (ui.panel === "journal" && code.startsWith("Arrow")) $("fish").scrollBy({ top: code === "ArrowDown" ? 130 : code === "ArrowUp" ? -130 : 0 });
  return ["Tab", "Space", "Enter", "ArrowUp", "ArrowDown"].includes(code);
}

const price = (amount) => money(amount);

function drawShop(ui, game) {
  const list = shopList(game);
  if (!list.length) return;
  ui.chosen ||= (list.find((entry) => entry.afford && !game.bought[entry.kind]) || list.find((entry) => entry.afford && entry.kind === ui.last) || list.findLast((entry) => entry.afford) || list.toSorted((a, b) => a.price - b.price)[0]).kind;
  const look = JSON.stringify([list, ui.chosen, hasRoom(game)]);
  if (look === ui.drawn) return;
  ui.drawn = look;
  const rows = $("rows");
  while (rows.children.length < list.length) {
    const row = document.createElement("button");
    row.className = "row";
    row.innerHTML = '<canvas width="120" height="120"></canvas><span class="name"></span><span class="cost"></span>';
    rows.append(row);
  }
  while (rows.children.length > list.length) rows.lastChild.remove();
  list.forEach(({ kind, afford, price: cost }, i) => {
    const row = rows.children[i];
    if (row.dataset.kind !== kind) {
      row.dataset.kind = kind;
      portrait(row.querySelector("canvas"), kind);
      row.querySelector(".name").textContent = THINGS[kind].name;
      row.onclick = () => ((ui.chosen = kind), (ui.drawn = ""));
    }
    row.querySelector(".cost").textContent = price(cost);
    row.classList.toggle("chosen", ui.chosen === kind);
    row.classList.toggle("poor", !afford);
  });
  rows.classList.toggle("many", list.length > 4);
  rows.querySelector(".chosen")?.scrollIntoView({ block: "nearest" });
  const chosen = list.find((entry) => entry.kind === ui.chosen) || list[0];
  $("does").textContent = hasRoom(game) ? THINGS[chosen.kind].does : "The pond is full. Sink a works, or drag something onto this box to get back what it cost.";
  const button = $("buy");
  button.disabled = !chosen.afford || !hasRoom(game);
  button.textContent = !hasRoom(game) ? "No room on the water" : chosen.afford ? `Buy for ${price(chosen.price)}` : `${price(chosen.price - game.money)} short`;
}

function drawJournal(game) {
  const list = $("fish");
  list.replaceChildren();
  for (const [id, kind] of Object.entries(FISH)) {
    const caught = game.fishing.caught[id];
    const entry = document.createElement("div");
    entry.className = "entry";
    const canvas = document.createElement("canvas");
    canvas.width = 200;
    canvas.height = 96;
    const c = canvas.getContext("2d");
    c.scale(2, 2);
    c.translate(50, 24);
    fishFromSide(c, id, 84, Boolean(caught));
    const name = document.createElement("b");
    name.textContent = caught ? kind.name : "?";
    const facts = document.createElement("span");
    facts.textContent = caught ? `${caught.count} caught, best ${caught.best} cm` : "";
    const note = document.createElement("i");
    note.textContent = caught ? kind.note : "";
    entry.append(canvas, name, facts, note);
    list.append(entry);
  }
}

// One short line, only while it's useful, and never again once it's been acted on.
function hintFor(ui, game, keyboard, finger) {
  const { fishing, works, lesson, bought } = game;
  const { rod, total } = fishing;
  const tips = (game.tips ||= {});
  const has = (kind) => works.things.find((thing) => thing.kind === kind);
  const carried = works.things.find((thing) => thing.dragged);
  if (carried?.boxed) return `Let go to put it back for ${money(carried.paid ?? THINGS[carried.kind].price)}.`;
  if (lesson?.rod) return game.tips.rod ? "It's watching." : keyboard ? "It's watching you fish. Tab, then Space to stop." : "It's watching you fish. Tap it to stop.";
  const pupil = lesson && works.things.find((thing) => thing.id === lesson.hand);
  if (pupil && !lesson.started && !rodInReach(pupil) && !works.things.some((thing) => inReach(pupil, thing))) return keyboard ? "Nothing in its reach. Arrows move it closer." : "Nothing in its reach. Drag it closer to something.";
  if (lesson) return lesson.started ? (lesson.idle > 30 ? "Anything else?" : "It's watching.") : keyboard ? "Show it: Tab to a handle or the rod, hold Space." : rodInReach(pupil) && !tips.rod ? "Show it a handle, or your rod." : "Show it. Work any brass in the light.";
  if (rod.state === "fight" && !handOnRod(game)) {
    if (rod.tension > 0.86 && total < 12) return "Let go! Let it run.";
    if (total < 1) return keyboard ? "Hold Space to reel." : "Hold to reel it in.";
    if (total < 4 && !rod.pressing && rod.tension < 0.3) return "It's tired. Reel!";
    return "";
  }
  if (rod.state === "bite" && total < 3) return "Now! Press!";
  if (rod.state === "wait" && total < 1) return "Wait until the float goes under.";
  if (total < 1 && rod.state === "idle") return keyboard ? "Arrows aim. Space casts." : "Press the water near a fish.";
  if (!bought.mill && game.money >= THINGS.mill.price) return "Something in the tackle box is affordable.";
  if (has("mill") && !tips.milled) return keyboard ? "Tab to the crank, hold Space." : "Turn the crank, round and round.";
  if (has("stamp")?.tray.length > 2 && !tips.stamped) return "Press the big button.";
  if (has("horn")?.tray.length > 2 && !tips.tooted) return "Pull the cord, then let go.";
  if (has("laundry")?.tray.length && !tips.washed) return keyboard ? "Tab to the brush, hold Space." : "Scrub the washboard, up and down.";
  if (has("exporter")?.tray.length && !tips.flung) return keyboard ? "Hold Space, pick a target with the arrows, let go." : "Flick the dart at something. Harder flies further.";
  if (has("copier")?.tray.length && !tips.copied) return "Hold the Photocopier's brass lid down.";
  const hands = works.things.filter((thing) => thing.kind === "hand");
  if (!hasRoom(game) && !readyGroups(game).length && (!has("mill") || hands.length < 2)) return keyboard ? "The pond is full. Delete puts something back." : "The pond is full. Drag something onto the tackle box to put it back.";
  if (hands.length && !tips.learned) return keyboard ? "Tab to the glove and press Space." : "Tap the glove. It wants to be shown something.";
  // The first works a hand is about to sink. There's a minute and a half to say so.
  if (!tips.kept && (tips.keepSaid || 0) < 2400 && readyGroups(game).some((group) => !group.kept && lampHand(game, group))) {
    tips.keepSaid = (tips.keepSaid || 0) + 1;
    return keyboard ? "A hand will sink what's glowing. To keep it up, Tab to its lamp and tap Space." : "A hand will sink what's glowing. To keep it up, tap its lamp.";
  }
  if (has("box") && !has("box").owner && !tips.pulled) return keyboard ? "Hold Space on the drawer, arrows aim, let go." : "Pull the drawer out and let go over open water.";
  // Something was moved out of a hand's reach, and whatever it was part of has stopped.
  if (hands.some((hand) => hand.tape?.touches.some(({ target }) => works.things.some((thing) => thing.id === target && !thing.dragged && !thing.glide && !inReach(hand, thing))))) return "A hand can't reach what it was shown. Move them closer.";
  if (has("school")?.note?.startsWith("no idle")) return "A blank hand learns beside the kind of thing another hand knows.";
  if (has("school") && !has("school").owner && !tips.rung && hands.some((hand) => !hand.tape)) return keyboard ? "Hold Space on the bell. Blank hands are listening." : "Swing the bell. Blank hands are listening.";
  // Lit for a while, with a hand that holds lamps about, but not within its reach.
  if (readyGroups(game).some((group) => !group.kept && game.tick - group.since > 1800 && !lampHand(game, group)) && holdsLamps(works).length) return "That hand can't reach this lamp. Hold it yourself.";
  if (["box", "ditto"].some((kind) => has(kind)?.note === "no gap big enough") && (tips.gapSaid || 0) < 1800) {
    tips.gapSaid = (tips.gapSaid || 0) + 1;
    return "It needs a wider gap. Move something over.";
  }
  if (has("ditto") && !has("ditto").owner && !tips.dittoed && readyGroups(game).length) return keyboard ? "Hold Space on the pen, arrows aim, let go over a works." : "Drag the pen onto a works and let go.";
  // Said for a while, then dropped. It's an idea, not an instruction.
  if (!tips.lamp && (tips.lampSaid || 0) < 1200 && game.sunk.length && readyGroups(game).some(({ lamp }) => hands.some((hand) => !hand.tape && Math.hypot(hand.x - lamp.x, hand.y - lamp.y) <= RULES.lampReach))) {
    tips.lampSaid = (tips.lampSaid || 0) + 1;
    return "A lamp has a brass rim. A hand can hold it, too.";
  }
  if (!tips.wound && hands.some((hand) => hand.tape && hand.spring <= 0)) return "It ran down. Turn the key on its back.";
  if (!game.sunk.length && readyGroups(game).length) return "Nothing here needs you. Hold the lamp to sink it. It will keep earning.";
  if (game.sunk.length === 1 && game.sunk[0].t < 900) return `Still earning down there. What you float next earns ×${works.multiplier}, and costs more.`;
  if (!game.sunk.length && (tips.wound || 0) > 40 && hands.length > 1 && !hands.some((hand) => hands.some((other) => hand.tape?.turns[other.id]))) return "A hand can be shown a key, too.";
  if (finger && !tips.picked && tips.milled && works.things.length > 2) return has("copier") ? "Hold still on anything to pick it up. Slide off the Photocopier's lid." : "Hold still on anything to pick it up.";
  if (!tips.rod && tips.learned > 1 && hands.some((hand) => !hand.tape && rodInReach(hand))) return "This one can reach your rod.";
  return "";
}

export function learnTips(game) {
  const tips = (game.tips ||= {});
  for (const event of game.events) {
    if (["milled", "stamped", "tooted", "learned", "washed", "flung", "copied"].includes(event.type) && (event.who === "player" || event.type === "learned")) tips[event.type] = (tips[event.type] || 0) + 1;
    if (event.type === "picked") tips.picked = 1;
    if (["pulled", "dittoed"].includes(event.type)) tips[event.type] = 1;
    // A swing that taught nobody hasn't shown what the bell is for.
    if (event.type === "schooled") tips.rung = 1;
    if (event.type === "learned" && game.works.things.some((thing) => thing.id === event.id && thing.tape?.touches.some((touch) => touch.target === "lamp"))) tips.lamp = 1;
    if (event.type === "kept") tips.kept = 1;
    if (event.type === "putback") tips.putback = 1;
    if (event.type === "learned" && game.works.things.some((thing) => thing.id === event.id && thing.tape?.rod)) tips.rod = 1;
    if (event.type === "wound" && event.who === "player") tips.wound = (tips.wound || 0) + 1;
  }
}

const set = (ui, id, value) => {
  if (ui.shown[id] === value) return;
  ui.shown[id] = value;
  $(id).textContent = value;
};
const big = (n) => (n < 1e6 ? n.toLocaleString("en-US") : money(n).slice(1));
export function drawUi(ui, game, keyboard, finger) {
  const { works } = game;
  set(ui, "money", money(Math.floor(game.money * 100 + 1e-6) / 100));
  const sunk = sunkRate(game);
  const rate = sunk + (game.surfaceRate > 0.02 ? game.surfaceRate : 0);
  set(ui, "rate", rate > 0.05 ? `${money(rate)} a second` : "");
  set(ui, "times", works.multiplier > 1 ? `new minnows worth ×${big(works.multiplier)}` : "");
  set(ui, "hint", ui.panel ? "" : hintFor(ui, game, keyboard, finger));
  // Contraptions reach right up to the header, so their hints are read on the jetty instead.
  $("hint").classList.toggle("low", works.things.length > 0);
  $("hint").classList.toggle("urgent", ui.shown.hint.startsWith("Now!") || ui.shown.hint.startsWith("Let go!"));
  const list = shopList(game);
  $("box").hidden = !list.length;
  // While something is carried, the box is where it can go back.
  const carried = works.things.find((thing) => thing.dragged);
  $("box").classList.toggle("open", Boolean(carried));
  $("box").classList.toggle("over", Boolean(carried?.boxed));
  $("box").classList.toggle("rich", hasRoom(game) && list.some((entry) => entry.afford));
  $("box").classList.toggle("call", !ui.panel && list.some((entry) => entry.afford && !game.bought[entry.kind]));
  if (ui.panel === "shop") drawShop(ui, game);
}
export function greet(amount) {
  const note = $("away");
  note.textContent = `While you were away, the pond made ${money(amount)}.`;
  note.hidden = false;
  setTimeout(() => (note.hidden = true), 7000);
}
export const showMuted = (muted) => ($("sound").textContent = muted ? "Sound is off" : "Sound is on");
