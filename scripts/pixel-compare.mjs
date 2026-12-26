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
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import {
  CannotMeasure, checkHidden, COMMON_FLAGS, commonOptions, EXIT, LABEL, launchFor, numberOption, overall, runAsCommand, visit,
} from './lib/page-visit.mjs';
import { DEFAULTS, heatmap, judge, sideBySide } from './lib/pixel-diff.mjs';

// ---------------------------------------------------------------- capture

function photograph(browser, url, width, index, options) {
  return visit(browser, url, width, index, options, async (page, size) => {
    const png = await page.screenshot({ fullPage: true, animations: 'disabled', clip: { x: 0, y: 0, width, height: size.height } });
    const { data, info } = await sharp(png, { limitInputPixels: false }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
    if (info.width !== width || info.height !== size.height || info.channels !== 3) {
      throw new CannotMeasure(`unexpected screenshot of ${url}: ${info.width}×${info.height}, expected ${width}×${size.height}`);
    }
    return { width, height: info.height, data, overflow: Math.max(0, size.contentWidth - width) };
  });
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
  checkHidden(hide, originals[0], cloned);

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
    browser = await launchFor(options);
    report.browser = `chromium ${browser.version()}`;
    for (const width of options.widths) {
      try {
        report.widths.push(await compareWidth(browser, width, options));
      } catch (error) {
        if (!(error instanceof CannotMeasure)) throw error;
        report.widths.push({ width, verdict: 'inconclusive', reason: error.message });
      }
    }
    report.verdict = overall(report.widths.map((entry) => entry.verdict));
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
      ...COMMON_FLAGS,
      shots: { type: 'string', default: '2' },
      threshold: { type: 'string', default: String(DEFAULTS.threshold) },
      'max-blind': { type: 'string', default: String(DEFAULTS.maxBlind * 100) },
    },
  });
  const options = commonOptions(values, 'compare');
  const report = await comparePages({
    ...options,
    shots: numberOption('shots', values.shots, 2),
    limits: { threshold: numberOption('threshold', values.threshold, 0), maxBlind: numberOption('max-blind', values['max-blind'], 0) / 100 },
  });
  console.log(describe(report, options.out));
  return EXIT[report.verdict];
}

runAsCommand(import.meta.url, main);
