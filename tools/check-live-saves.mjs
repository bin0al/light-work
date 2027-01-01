// Loads saves from earlier milestones on the published page (or any address), pulls the
// floating drawer with a real touch, and reloads. Usage: node tools/check-live-saves.mjs [URL] [shots folder]
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { pack } from "../src/save.js";
import { checkpoint } from "../src/sim/checkpoints.js";
import { handleOf } from "../src/sim/works.js";

const url = process.argv[2] || "https://bin0al.github.io/light-work/";
const KEY = "light-work/save";
const browser = await chromium.launch();
let bad = 0;
const check = (name, ok, more = "") => (console.log(`${ok ? "ok  " : "FAIL"} ${name} ${more}`), (bad += !ok));
for (const name of ["save-first", "save-milestone-1", "save-milestone-2-heap", "save-milestone-2-rod", "save-milestone-3-crew"]) {
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  const problems = [];
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("response", (response) => response.status() >= 400 && problems.push(`${response.status()} ${response.url()}`));
  const text = readFileSync(new URL(`../tests/fixtures/${name}.json`, import.meta.url), "utf8");
  const old = JSON.parse(text);
  await page.addInitScript(([key, save]) => sessionStorage.put || (sessionStorage.put = "1", localStorage.setItem(key, save)), [KEY, text]);
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(3000);
  if (process.argv[3]) await page.screenshot({ path: `${process.argv[3]}/live-${name}.png` });
  await page.reload({ waitUntil: "networkidle" });
  const now = JSON.parse(await page.evaluate((key) => localStorage.getItem(key), KEY));
  const count = (save) => `${save.game.works.things.length} afloat, ${(save.game.sunk || []).length} sunk`;
  check(name, !problems.length && count(now) === count(old) && now.game.money >= old.game.money, `${count(old)} -> ${count(now)}, $${Math.round(old.game.money)} -> $${Math.round(now.game.money)} ${problems.join("; ")}`);
  await page.close();
}
// A pond with the floating drawer in it: pull it out with one finger and something is bought.
{
  const yard = checkpoint("yard", 1);
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.addInitScript(([key, save]) => sessionStorage.put || (sessionStorage.put = "1", localStorage.setItem(key, save)), [KEY, pack(yard)]);
  await page.goto(url, { waitUntil: "networkidle" });
  const cdp = await context.newCDPSession(page);
  const scale = Math.min(390 / 400, 780 / 720);
  const at = ({ x, y }) => ({ x: (390 - 400 * scale) / 2 + x * scale, y: (780 - 720 * scale) / 2 + y * scale });
  const from = handleOf(yard.works.things.find((thing) => thing.kind === "box"));
  const to = { x: 230, y: 330 };
  const touch = (type, point) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: point ? [at(point)] : [] });
  await touch("touchStart", from);
  for (let i = 1; i <= 20; i++) (await touch("touchMove", { x: from.x + ((to.x - from.x) * i) / 20, y: from.y + ((to.y - from.y) * i) / 20 }), await page.waitForTimeout(30));
  if (process.argv[3]) await page.screenshot({ path: `${process.argv[3]}/live-drawer.png` });
  await touch("touchEnd");
  await page.waitForTimeout(1500);
  if (process.argv[3]) await page.screenshot({ path: `${process.argv[3]}/live-bought.png` });
  await page.reload({ waitUntil: "networkidle" });
  const now = JSON.parse(await page.evaluate((key) => localStorage.getItem(key), KEY));
  check("pulling the floating drawer", now.game.works.things.length === yard.works.things.length + 1, `${yard.works.things.length} -> ${now.game.works.things.length} afloat`);
}
await browser.close();
process.exit(bad ? 1 : 0);
