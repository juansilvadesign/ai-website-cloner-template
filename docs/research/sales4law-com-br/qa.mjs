// Capture original vs clone at 1440 and 390 (full page, after a slow scroll to fire reveals).
// Usage: node docs/research/sales4law-com-br/qa.mjs <clone-base-url> <out-dir>
import { chromium } from "/home/jaypy/.npm/_npx/381cec31605a419a/node_modules/playwright-core/index.mjs";
const [base, out] = process.argv.slice(2);
const targets = [["original", "https://sales4law.com.br/"], ["clone", base + "/sales4law-com-br/"]];
const browser = await chromium.launch();
const failed = [];
for (const w of [1440, 390]) {
  for (const [name, url] of targets) {
    const page = await browser.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
    page.on("response", (r) => { if (r.status() >= 400) failed.push(name + " " + r.status() + " " + r.url()); });
    page.on("pageerror", (e) => failed.push(name + " pageerror " + e.message));
    await page.goto(url, { waitUntil: "networkidle" });
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < h; y += 500) { await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(120); }
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(800);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await page.screenshot({ path: `${out}/${name}-${w}.png`, fullPage: true });
    console.log(name, w, "height", h, "hOverflow", ov);
    await page.close();
  }
}
await browser.close();
console.log(failed.length ? failed.join("\n") : "no failed requests / page errors");
