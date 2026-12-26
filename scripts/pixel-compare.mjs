#!/usr/bin/env node
/**
 * pixel-compare.mjs — measure a clone against the live original, instead of
 * judging "looks the same" by eye.
 *
 * The original is photographed at least twice. What changes between those
 * photographs is the page's own noise; the clone fails only for differences
 * beyond it. See lib/pixel-diff.mjs for the rules.
 *
 * Two photographs can miss a state (a carousel has more than two slides), so a
 * failure is confirmed with extra ones, of both pages, before it is reported.
 * That can only clear what comes from motion the original itself shows.
 *
 * Usage:
 *   npm run compare -- --original <url> --clone <url> --slug <slug>
 *
 *   --slug <slug>        write to docs/design-references/<slug>/qa/
 *   --out <dir>          write somewhere else instead
 *   --widths 1440,390    viewport widths (767 and below emulate a phone)
 *   --shots 2            photographs of the original before judging
 *   --confirm 3          extra photographs of both pages, only when the clone fails
 *   --settle 1000        ms to wait before each photograph
 *   --drift 6000         up to this many ms more, different for each photograph
 *   --hide <selector>    remove an element from both pages (repeatable); recorded
 *   --threshold 8        colour difference (0-255) treated as equal
 *   --max-blind 25       % of the page that may be too noisy to judge
 *
 * Exit code: 0 match · 1 the clone differs · 2 could not be measured. A 2 is
 * never a pass: the original refused us, was blank, or moves too much.
 *
 * Needs playwright-core plus its Chromium. Without the package in node_modules,
 * set PLAYWRIGHT_CORE=/path/to/node_modules/playwright-core.
 *
 * Point --clone at `npm run preview` (the production build), not `npm run dev`.
 * It opens pages as an ordinary visitor. It does not get around a login, a
 * paywall or a bot check; those end in exit code 2.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { DEFAULTS, heatmap, judge, sideBySide } from './lib/pixel-diff.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PHONE_MAX = 767;
/**
 * Motion driven by the time since loading looks still if every photograph is
 * taken equally long after loading. So each one waits a different while; golden
 * ratio steps spread any number of them evenly. The wait comes BEFORE the scroll:
 * many pages freeze a section once it is off screen, and only a later visit
 * freezes it at another point.
 */
const stagger = (index, drift) => Math.round(((index * 0.618034) % 1) * drift);
const EXIT = { pass: 0, fail: 1, inconclusive: 2 };

/** The page could not be measured. Always reported as "inconclusive", never as a match. */
export class CannotMeasure extends Error {}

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

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// ---------------------------------------------------------------- capture

/** Scroll like a visitor, so lazy images load and reveal animations run, then go back up. */
async function visitWholePage(page, viewport) {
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
  for (let attempt = 0; attempt < 20; attempt++) {
    await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
    await sleep(100);
    if ((await page.evaluate(() => window.scrollY)) === 0) return;
  }
  throw new CannotMeasure('the page did not scroll back to the top');
}

async function photograph(browser, url, width, index, { settle, drift, hide }) {
  const phone = width <= PHONE_MAX;
  const viewport = { width, height: phone ? 844 : 900 };
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone });
  try {
    const page = await context.newPage();
    let response;
    try {
      response = await page.goto(url, { waitUntil: 'load', timeout: 60_000 });
    } catch (error) {
      throw new CannotMeasure(`could not open ${url}: ${error.message.split('\n')[0]}`);
    }
    if (response && !response.ok()) throw new CannotMeasure(`${url} answered HTTP ${response.status()}`);
    // A page that polls never goes idle; the settle time below covers it.
    await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
    await sleep(stagger(index, drift));
    await visitWholePage(page, viewport);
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
    if (size.inner) throw new CannotMeasure(`${url} scrolls inside an inner container, so only its first screen is visible`);

    const png = await page.screenshot({ fullPage: true, animations: 'disabled', clip: { x: 0, y: 0, width, height: size.height } });
    const { data, info } = await sharp(png, { limitInputPixels: false }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
    if (info.width !== width || info.height !== size.height || info.channels !== 3) {
      throw new CannotMeasure(`unexpected screenshot of ${url}: ${info.width}×${info.height}, expected ${width}×${size.height}`);
    }
    return {
      width,
      height: info.height,
      data,
      finalUrl: page.url(),
      overflow: Math.max(0, size.contentWidth - width),
      hidden: hidden.slice(1),
    };
  } finally {
    await context.close();
  }
}

/** Both pages blank would be a perfect match, so a flat original is refused. */
function isFlat({ data }) {
  for (let i = 3; i < data.length; i++) if (Math.abs(data[i] - data[i % 3]) > DEFAULTS.threshold) return false;
  return true;
}

// ---------------------------------------------------------------- compare

async function savePng(file, { width, height, data }) {
  await sharp(data, { raw: { width, height, channels: 3 }, limitInputPixels: false }).png().toFile(file);
}

async function compareWidth(browser, width, options) {
  const { original, clone, out, shots, confirm, hide } = options;
  // Clone in the middle: drift of the original during the run then shows up as noise.
  const originals = [await photograph(browser, original, width, 0, options)];
  const clones = [await photograph(browser, clone, width, 0, options)];
  const [cloned] = clones;
  while (originals.length < shots) originals.push(await photograph(browser, original, width, originals.length, options));

  if (originals.some(isFlat)) throw new CannotMeasure('the original is a single flat colour: nothing to compare');
  hide.forEach((selector, i) => {
    if (cloned.hidden[i] + originals[0].hidden[i] === 0) throw new CannotMeasure(`--hide "${selector}" matches nothing on either page`);
  });

  let result = judge(originals, clones, options.limits);
  for (let extra = 0; extra < confirm && result.verdict === 'fail'; extra++) {
    originals.push(await photograph(browser, original, width, originals.length, options));
    clones.push(await photograph(browser, clone, width, clones.length, options));
    result = judge(originals, clones, options.limits);
  }
  const overflow = { original: Math.max(...originals.map((image) => image.overflow)), clone: Math.max(...clones.map((image) => image.overflow)) };
  const wider = overflow.clone > overflow.original + 1;

  await savePng(join(out, `original-${width}.png`), originals[0]);
  await savePng(join(out, `clone-${width}.png`), cloned);
  await savePng(join(out, `comparison-${width}.png`), sideBySide(originals[0], cloned));
  await savePng(join(out, `diff-${width}.png`), heatmap(cloned, result));

  return {
    width,
    verdict: wider ? 'fail' : result.verdict,
    finalUrls: { original: originals[0].finalUrl, clone: cloned.finalUrl },
    heights: { original: originals.map((image) => image.height), clone: clones.map((image) => image.height) },
    horizontalOverflow: overflow,
    noiseShare: result.noiseShare,
    blindShare: result.blindShare,
    blindBoxes: result.blindBoxes,
    failingCells: result.failingCells,
    failingPixels: result.failingPixels,
    failingBoxes: result.failingBoxes,
  };
}

/** Compare two live pages. Always writes pixel-report.json, whatever the outcome. */
export async function comparePages(input) {
  const options = { widths: [1440, 390], shots: 2, confirm: 3, settle: 1000, drift: 6000, hide: [], limits: {}, ...input };
  mkdirSync(options.out, { recursive: true });
  const report = {
    verdict: 'inconclusive',
    original: options.original,
    clone: options.clone,
    comparedAt: new Date().toISOString(),
    settings: { ...DEFAULTS, ...options.limits, shots: options.shots, confirm: options.confirm, settle: options.settle, drift: options.drift, hide: options.hide },
    widths: [],
  };
  let browser;
  try {
    if (!(options.shots >= 2)) throw new CannotMeasure('--shots must be 2 or more: one photograph cannot show what moves');
    if (new URL(options.original).href === new URL(options.clone).href) throw new CannotMeasure('original and clone are the same address');
    const chromium = await loadChromium();
    browser = await chromium.launch().catch((error) => {
      throw new CannotMeasure(`no browser (run: npx playwright-core install chromium): ${error.message.split('\n')[0]}`);
    });
    report.browser = `chromium ${browser.version()}`;
    for (const width of options.widths) {
      try {
        report.widths.push(await compareWidth(browser, width, options));
      } catch (error) {
        if (!(error instanceof CannotMeasure)) throw error;
        report.widths.push({ width, verdict: 'inconclusive', reason: error.message });
      }
    }
    const verdicts = report.widths.map((entry) => entry.verdict);
    report.verdict = verdicts.includes('fail') ? 'fail'
      : verdicts.length > 0 && verdicts.every((verdict) => verdict === 'pass') ? 'pass' : 'inconclusive';
  } catch (error) {
    report.reason = error.message;
    if (!(error instanceof CannotMeasure)) throw error;
  } finally {
    await browser?.close();
    writeFileSync(join(options.out, 'pixel-report.json'), `${JSON.stringify(report, null, 2)}\n`);
  }
  return report;
}

// ---------------------------------------------------------------- command line

const percent = (share) => `${(share * 100).toFixed(share > 0 && share < 0.001 ? 3 : 1)}%`;
const LABEL = { pass: '✅ match', fail: '❌ differs', inconclusive: '⚠️  could not be measured' };

function describe(report, out) {
  const lines = [];
  if (report.reason) lines.push(report.reason);
  for (const entry of report.widths) {
    lines.push(`${entry.width}px  ${LABEL[entry.verdict]}`);
    if (entry.reason) { lines.push(`  ${entry.reason}`); continue; }
    const [heights, cloneHeights] = [entry.heights.original, entry.heights.clone].map((all) => [...new Set(all)].join(' / '));
    lines.push(`  height: original ${heights}, clone ${cloneHeights} (photographs: ${entry.heights.original.length} and ${entry.heights.clone.length})`);
    lines.push(`  moves by itself: ${percent(entry.noiseShare)} of the page; too noisy to judge: ${percent(entry.blindShare)}`);
    if (entry.horizontalOverflow.clone > entry.horizontalOverflow.original + 1) {
      lines.push(`  the clone is ${entry.horizontalOverflow.clone}px wider than the screen`);
    }
    const list = (title, boxes) => {
      if (boxes.length === 0) return;
      lines.push(`  ${title}:`);
      for (const box of [...boxes].slice(0, 10).sort((a, b) => a.y - b.y)) lines.push(`    y ${box.y}, x ${box.x}, ${box.width}×${box.height}`);
      if (boxes.length > 10) lines.push(`    and ${boxes.length - 10} smaller (pixel-report.json)`);
    };
    list('differs beyond the noise', entry.failingBoxes);
    list('not judged, look at these yourself', entry.blindBoxes);
  }
  lines.push('', `${LABEL[report.verdict]}  →  ${out}`);
  if (report.verdict === 'fail') lines.push('Open diff-<width>.png: red differs, blue was not judged. If red sits on something that moves, repeat with --confirm 8.');
  return lines.join('\n');
}

async function main() {
  const { values } = parseArgs({
    options: {
      original: { type: 'string' }, clone: { type: 'string' }, slug: { type: 'string' }, out: { type: 'string' },
      widths: { type: 'string', default: '1440,390' }, shots: { type: 'string', default: '2' },
      confirm: { type: 'string', default: '3' },
      settle: { type: 'string', default: '1000' }, drift: { type: 'string', default: '6000' }, hide: { type: 'string', multiple: true, default: [] },
      threshold: { type: 'string', default: String(DEFAULTS.threshold) },
      'max-blind': { type: 'string', default: String(DEFAULTS.maxBlind * 100) },
    },
  });
  if (!values.original || !values.clone || !(values.slug || values.out)) {
    throw new CannotMeasure('usage: npm run compare -- --original <url> --clone <url> --slug <slug>');
  }
  if (values.slug && !/^[a-z0-9][a-z0-9-]*$/.test(values.slug)) throw new CannotMeasure(`not a slug: ${values.slug}`);
  const number = (name, text, min) => {
    const value = Number(text);
    if (text.trim() === '' || !Number.isFinite(value) || value < min) throw new CannotMeasure(`--${name}: "${text}" is not valid`);
    return value;
  };
  const out = values.out ? resolve(values.out) : join(REPO_ROOT, 'docs/design-references', values.slug, 'qa');
  const report = await comparePages({
    original: values.original,
    clone: values.clone,
    out,
    widths: values.widths.split(',').map((width) => number('widths', width, 200)),
    shots: number('shots', values.shots, 2),
    confirm: number('confirm', values.confirm, 0),
    settle: number('settle', values.settle, 0),
    drift: number('drift', values.drift, 0),
    hide: values.hide,
    limits: { threshold: number('threshold', values.threshold, 0), maxBlind: number('max-blind', values['max-blind'], 0) / 100 },
  });
  console.log(describe(report, out));
  return EXIT[report.verdict];
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  // Any crash is a 2 as well: Node's own exit code 1 would read as "the clone differs".
  main().then((code) => { process.exitCode = code; }, (error) => {
    console.error(error instanceof CannotMeasure || error.code?.startsWith('ERR_PARSE_ARGS') ? error.message : error);
    process.exitCode = EXIT.inconclusive;
  });
}
