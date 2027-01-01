// Real time, real touch, no harness: does it play, save, reload, and keep up?
import { spawn } from "node:child_process";
import { chromium } from "playwright";
const port = 9000 + Math.floor(Math.random() * 900);
const web = spawn(process.execPath, ["tools/serve.mjs", String(port)], { stdio: ["ignore", "pipe", "inherit"] });
await new Promise((r) => web.stdout.once("data", r));
const url = `http://localhost:${port}/light-work/`;
const browser = await chromium.launch();
const errors = [];
const open = async (options, address = url) => {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(address);
  return page;
};
const phone = { viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };
async function touch() {
  const page = await open(phone);
  await page.waitForTimeout(500);
  const money = () => page.textContent("#money");
  const cdp = await page.context().newCDPSession(page);
  let down = false;
  const finger = async (type) => { down = type === "touchStart"; await cdp.send("Input.dispatchTouchEvent", { type, touchPoints: down ? [{ x: 195, y: 250 }] : [] }); };
  const until = Date.now() + 40000;
  while (Date.now() < until && (await money()) === "$0") {
    const hint = await page.textContent("#hint");
    if (hint.startsWith("Now!") || hint.startsWith("Hold")) { if (!down) await finger("touchStart"); }
    else if (hint.startsWith("Let go")) { if (down) await finger("touchEnd"); }
    else if (hint.startsWith("Press the water")) { await finger("touchStart"); await page.waitForTimeout(80); await finger("touchEnd"); }
    await page.waitForTimeout(40);
  }
  if (down) await finger("touchEnd");
  const got = await money();
  await page.reload();
  await page.waitForTimeout(500);
  return `touch: caught a fish for ${got}; after reload ${await money()}`;
}
async function keys() {
  const page = await open({ viewport: { width: 1100, height: 760 } });
  await page.keyboard.press("ArrowUp");
  const until = Date.now() + 40000;
  let down = false;
  const hold = async (want) => { if (want !== down) await page.keyboard[want ? "down" : "up"]("Space"); down = want; };
  while (Date.now() < until && (await page.textContent("#money")) === "$0") {
    const hint = await page.textContent("#hint");
    if (hint.startsWith("Now!") || hint.startsWith("Hold")) await hold(true);
    else if (hint.startsWith("Arrows aim")) { await hold(true); await page.waitForTimeout(60); await hold(false); }
    else await hold(false);
    await page.waitForTimeout(40);
  }
  return `keyboard: caught a fish for ${await page.textContent("#money")}`;
}
async function speed(name) {
  const page = await open({ ...phone, deviceScaleFactor: 2 }, `${url}?harness&seed=1`);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  return page.evaluate((name) => {
    window.__harness.goto(name);
    window.__harness.step(5);
    const c = document.getElementById("pond").getContext("2d");
    const start = performance.now();
    for (let i = 0; i < 60; i++) { window.__harness.step(1); c.getImageData(0, 0, 1, 1); }
    return `${name}: ${((performance.now() - start) / 60).toFixed(1)} ms a frame, CPU slowed 4x`;
  }, name);
}
// "node tools/check-real.mjs speed" skips the play checks.
if (process.argv[2] !== "speed") console.log((await Promise.all([touch(), keys()])).join("\n"));
for (const name of ["start", "crowd", "deep", "heap", "yard"]) console.log(await speed(name));
console.log(errors.length ? errors.join("\n") : "no errors");
await browser.close();
web.kill();
