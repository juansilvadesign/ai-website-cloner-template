/**
 * page-visit.mjs — open a page the way a visitor does, for the tools that
 * compare a clone with its original (pixel-compare.mjs, text-compare.mjs) and
 * the one that lists a site's pages (route-list.mjs).
 *
 * Whatever keeps a page from being measured is a CannotMeasure, which the tools
 * report as "inconclusive" and exit code 2, never as a match.
 */

import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PHONE_MAX = 767;
export const EXIT = { pass: 0, fail: 1, inconclusive: 2 };
export const LABEL = { pass: '✅ match', fail: '❌ differs', inconclusive: '⚠️  could not be measured' };

/** The page could not be measured. Always reported as "inconclusive", never as a match. */
export class CannotMeasure extends Error {}

/**
 * Motion driven by the time since loading looks still if every visit is read
 * equally long after loading. So each one waits a different while; golden ratio
 * steps spread any number of them evenly. The wait comes BEFORE the scroll: many
 * pages freeze a section once it is off screen, and only a later visit freezes
 * it at another point.
 */
const stagger = (index, drift) => Math.round(((index * 0.618034) % 1) * drift);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** The project's own playwright-core, or the copy PLAYWRIGHT_CORE points at. */
async function loadChromium() {
  const from = process.env.PLAYWRIGHT_CORE;
  try {
    const module = await import(from ? pathToFileURL(join(resolve(from), 'index.mjs')).href : 'playwright-core');
    return module.chromium;
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    throw new CannotMeasure(`playwright-core not found${from ? ` in ${from}` : ''}. Install it, or set PLAYWRIGHT_CORE to the folder of an existing copy`);
  }
}

/** Refuses a page compared with itself, then starts the browser. */
export async function launchFor({ original, clone }) {
  if (new URL(original).href === new URL(clone).href) throw new CannotMeasure('original and clone are the same address');
  return launch();
}

export async function launch() {
  const chromium = await loadChromium();
  return chromium.launch().catch((error) => {
    throw new CannotMeasure(`no browser (run: npx playwright-core install chromium): ${error.message.split('\n')[0]}`);
  });
}

/** Scroll like a visitor, so lazy images load and reveal animations run, then go back up. */
async function visitWholePage(page, viewport, linksOnly) {
  await page.mouse.move(viewport.width / 2, viewport.height / 2);
  for (let step = 0, last = -1; step < 400; step++) {
    await page.mouse.wheel(0, Math.round(viewport.height * 0.7));
    await sleep(120);
    const y = await page.evaluate(() => window.scrollY);
    const atEnd = await page.evaluate(
      () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2,
    );
    if (atEnd || (y === last && step > 5)) break;
    last = y;
  }
  if (linksOnly) return;
  for (let attempt = 0; attempt < 20; attempt++) {
    await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
    await sleep(100);
    if ((await page.evaluate(() => window.scrollY)) === 0) return;
  }
  throw new CannotMeasure('the page did not scroll back to the top');
}

/**
 * Visit `url` once and hand the settled page to `read`. Resolves to what `read`
 * returns, plus where the visit ended and how many elements each --hide removed.
 * `linksOnly` is for a reader that needs no measurable page: it may stay scrolled
 * down, or scroll inside a container. `prepare` gets the page before it opens `url`.
 */
export async function visit(browser, url, width, index, { settle, drift, hide, linksOnly = false, prepare = () => {} }, read) {
  const phone = width <= PHONE_MAX;
  const viewport = { width, height: phone ? 844 : 900 };
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone });
  try {
    const page = await context.newPage();
    prepare(page);
    let response;
    try {
      response = await page.goto(url, { waitUntil: 'load', timeout: 60_000 });
    } catch (error) {
      throw new CannotMeasure(`could not open ${url}: ${error.message.split('\n')[0]}`);
    }
    if (response && !response.ok()) throw Object.assign(new CannotMeasure(`${url} answered HTTP ${response.status()}`), { status: response.status(), at: page.url() });
    // A page that polls never goes idle; the settle time below covers it.
    await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
    await sleep(stagger(index, drift));
    await visitWholePage(page, viewport, linksOnly);
    await page.waitForFunction(() => [...document.images].every((image) => image.complete), null, { timeout: 15_000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready.then(() => true));

    const hidden = await page.evaluate((selectors) => selectors.map((selector) => {
      const found = document.querySelectorAll(selector);
      for (const element of found) element.style.setProperty('display', 'none', 'important');
      return found.length;
    }), ['astro-dev-toolbar', ...hide]);
    await sleep(settle);

    const size = await page.evaluate(() => {
      const root = document.documentElement;
      const inner = [...document.querySelectorAll('body, body *')].some((element) =>
        element.scrollHeight > element.clientHeight + innerHeight / 2 &&
        element.clientHeight > innerHeight * 0.8 && element.clientWidth > innerWidth * 0.8 &&
        /auto|scroll/.test(getComputedStyle(element).overflowY));
      return { height: root.scrollHeight, contentWidth: root.scrollWidth, inner: inner && root.scrollHeight <= innerHeight + 2 };
    });
    if (size.inner && !linksOnly) throw new CannotMeasure(`${url} scrolls inside an inner container, so only its first screen is visible`);

    return { ...await read(page, size, response), finalUrl: page.url(), hidden: hidden.slice(1) };
  } finally {
    await context.close();
  }
}

/** A --hide that removes nothing is a typo, and would leave the banner in the comparison. */
export function checkHidden(hide, original, clone) {
  hide.forEach((selector, i) => {
    if (clone.hidden[i] + original.hidden[i] === 0) throw new CannotMeasure(`--hide "${selector}" matches nothing on either page`);
  });
}

/** A page that checks the visitor instead of showing the site. */
export const isBotCheck = (title = '') =>
  /^(?:just a moment|attention required|access denied|verifying you are human|checking your browser|vercel security checkpoint)/i.test(title);

/** One width that differs is enough to fail; a pass needs every width to pass. */
export function overall(verdicts) {
  if (verdicts.includes('fail')) return 'fail';
  return verdicts.length > 0 && verdicts.every((verdict) => verdict === 'pass') ? 'pass' : 'inconclusive';
}

// ---------------------------------------------------------------- command line

export function numberOption(name, text, min) {
  const value = Number(text);
  if (text.trim() === '' || !Number.isFinite(value) || value < min) throw new CannotMeasure(`--${name}: "${text}" is not valid`);
  return value;
}

/** The flags every comparison takes, already checked. */
export const COMMON_FLAGS = {
  original: { type: 'string' }, clone: { type: 'string' }, slug: { type: 'string' }, out: { type: 'string' },
  widths: { type: 'string', default: '1440,390' }, confirm: { type: 'string', default: '3' },
  settle: { type: 'string', default: '1000' }, drift: { type: 'string', default: '6000' },
  hide: { type: 'string', multiple: true, default: [] },
};
export function commonOptions(values, command) {
  if (!values.original || !values.clone || !(values.slug || values.out)) {
    throw new CannotMeasure(`usage: npm run ${command} -- --original <url> --clone <url> --slug <slug>`);
  }
  if (values.slug && !/^[a-z0-9][a-z0-9-]*$/.test(values.slug)) throw new CannotMeasure(`not a slug: ${values.slug}`);
  return {
    original: values.original,
    clone: values.clone,
    out: values.out ? resolve(values.out) : join(REPO_ROOT, 'docs/design-references', values.slug, 'qa'),
    widths: values.widths.split(',').map((width) => numberOption('widths', width, 200)),
    confirm: numberOption('confirm', values.confirm, 0),
    settle: numberOption('settle', values.settle, 0),
    drift: numberOption('drift', values.drift, 0),
    hide: values.hide,
  };
}

/** Run `main` when the file was called as a command. Any crash is a 2: Node's own exit code 1 would read as "the clone differs". */
export function runAsCommand(moduleUrl, main) {
  if (!process.argv[1] || moduleUrl !== pathToFileURL(resolve(process.argv[1])).href) return;
  main().then((code) => { process.exitCode = code; }, (error) => {
    console.error(error instanceof CannotMeasure || error.code?.startsWith('ERR_PARSE_ARGS') ? error.message : error);
    process.exitCode = EXIT.inconclusive;
  });
}
