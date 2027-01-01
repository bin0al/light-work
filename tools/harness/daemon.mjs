// Holds one browser session open between harness commands.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const shots = join(root, "playtest/shots");
const [seed, size, hand] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const KEYS = { work: "Space", left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", next: "Tab", shop: "KeyB", journal: "KeyJ", back: "Escape", confirm: "Enter", carry: "ShiftLeft" };
const CIRCLE_RADIUS = 20;
const CIRCLE_FRAMES = 36;

mkdirSync(shots, { recursive: true });
const webPort = 20000 + Math.floor(Math.random() * 20000);
const web = spawn(process.execPath, [join(root, "tools/serve.mjs"), String(webPort)], { stdio: ["ignore", "pipe", "inherit"], windowsHide: true });
await new Promise((ready) => web.stdout.once("data", ready));
const slug = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).name;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1.5, hasTouch: hand === "touch" });
// With --touch the pointer is a real finger, which the game treats differently from a mouse.
const finger = hand === "touch" ? await page.context().newCDPSession(page) : null;
const touch = (type) => finger.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: at.x, y: at.y }] });
let errors = [];
page.on("pageerror", (error) => errors.push(String(error.stack || error)));
page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
page.on("requestfailed", (request) => errors.push(`Request failed: ${request.url()}`));
page.on("response", (response) => response.status() >= 400 && errors.push(`${response.status()} ${response.url()}`));
await page.goto(`http://localhost:${webPort}/${slug}/?harness&seed=${seed}`);
await page.waitForFunction(() => window.__harness, null, { timeout: 10000 }).catch(() => errors.push("The game never became ready."));

const aim = { x: 0.5, y: 0.5 };
const at = { x: width / 2, y: height / 2 };
let pressed = false;
let angle = 0;
const held = new Set();

const step = (frames) => page.evaluate((n) => window.__harness.step(n), frames);
const move = async (x, y) => {
  at.x = x;
  at.y = y;
  if (!finger) await page.mouse.move(x, y);
  else if (pressed) await touch("touchMove");
};
const press = async () => {
  await (finger ? touch("touchStart") : page.mouse.down());
  pressed = true;
};
const release = async () => {
  if (pressed) await (finger ? touch("touchEnd") : page.mouse.up());
  pressed = false;
};
async function setKeys(wanted) {
  for (const key of [...held]) if (!wanted.has(key)) (await page.keyboard.up(key), held.delete(key));
  for (const key of wanted) if (!held.has(key)) (await page.keyboard.down(key), held.add(key));
}

async function run(text) {
  if (text === "shot") {
    await page.evaluate(() => window.__harness.draw());
    const last = Math.max(0, ...readdirSync(shots).map((name) => parseInt(name, 10) || 0));
    const path = `playtest/shots/${String(last + 1).padStart(4, "0")}.png`;
    await page.screenshot({ path: join(root, path) });
    return path;
  }
  const point = /^aim@([\d.]+),([\d.]+)$/.exec(text);
  if (point) {
    aim.x = Number(point[1]);
    aim.y = Number(point[2]);
    if (!pressed) await move(aim.x * width, aim.y * height);
    return;
  }
  const match = /^([a-z+]+):(\d+)$/.exec(text);
  if (!match) throw new Error(`Unknown step "${text}"`);
  const frames = Number(match[2]);
  const actions = match[1].split("+");
  if (actions[0] === "wait") {
    await release();
    await setKeys(new Set());
    await step(frames);
    return;
  }
  const unknown = actions.find((name) => !KEYS[name] && name !== "press" && name !== "circle");
  if (unknown) throw new Error(`Unknown action "${unknown}". Known: press, circle, wait, ${Object.keys(KEYS).join(", ")}`);
  await setKeys(new Set(actions.filter((name) => KEYS[name]).map((name) => KEYS[name])));
  const goal = { x: aim.x * width, y: aim.y * height };
  if (actions.includes("circle")) {
    for (let i = 0; i < frames; i++) {
      angle += (Math.PI * 2) / CIRCLE_FRAMES;
      await move(goal.x + Math.cos(angle) * CIRCLE_RADIUS, goal.y + Math.sin(angle) * CIRCLE_RADIUS);
      if (!pressed) await press();
      await step(1);
    }
  } else if (actions.includes("press")) {
    if (!pressed) {
      await move(goal.x, goal.y);
      await press();
    }
    const from = { ...at };
    if (from.x === goal.x && from.y === goal.y) await step(frames);
    else
      for (let i = 1; i <= frames; i++) {
        await move(from.x + ((goal.x - from.x) * i) / frames, from.y + ((goal.y - from.y) * i) / frames);
        await step(1);
      }
  } else {
    await release();
    await step(frames);
  }
}

const routes = {
  async do({ steps }) {
    const output = [];
    for (const text of steps) {
      const path = await run(text);
      if (path) output.push(path);
      if (errors.length) break;
    }
    await release();
    await setKeys(new Set());
    await page.evaluate(() => window.__harness?.draw());
    return output.join("\n");
  },
  state: async () => JSON.stringify(await page.evaluate(() => window.__harness.state()), null, 2),
  // "busiest" and "last" are the fullest and the final pond of the last bot run. Everything else is built by checkpoints.js.
  goto: ({ name }) => (["busiest", "last"].includes(name) ? page.evaluate((text) => window.__harness.load(text), readFileSync(join(root, `playtest/${name}.json`), "utf8")) : page.evaluate((to) => window.__harness.goto(to), name)),
};

async function quit() {
  await browser.close().catch(() => {});
  web.kill();
  process.exit(0);
}
const server = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const name = request.url.slice(1);
  if (name === "stop") {
    response.end("{}");
    return quit();
  }
  let output = "";
  try {
    output = await routes[name](JSON.parse(body || "{}"));
  } catch (error) {
    errors.push(error.message);
  }
  response.end(JSON.stringify({ output, errors }));
  errors = [];
});
server.listen(0, "127.0.0.1", () => {
  writeFileSync(join(root, "playtest/session.json"), JSON.stringify({ port: server.address().port, pid: process.pid }));
});
// A forgotten session closes itself.
setTimeout(quit, 3 * 60 * 60 * 1000);
