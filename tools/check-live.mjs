// Opens the published page (or any address) in a phone-sized browser and fails
// on errors or failed requests. Usage: node tools/check-live.mjs [URL] [screenshot.png]
import { chromium } from "playwright";

const url = process.argv[2] || "https://bin0al.github.io/light-work/";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const problems = [];
page.on("pageerror", (error) => problems.push(String(error)));
page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
page.on("requestfailed", (request) => problems.push(`failed: ${request.url()}`));
page.on("response", (response) => response.status() >= 400 && problems.push(`${response.status()} ${response.url()}`));
await page.goto(url, { waitUntil: "networkidle" });
await page.touchscreen.tap(200, 250);
await page.waitForTimeout(1500);
if (process.argv[3]) await page.screenshot({ path: process.argv[3] });
await browser.close();
console.log(problems.length ? problems.join("\n") : `No errors or failed requests at ${url}`);
process.exit(problems.length ? 1 : 0);
