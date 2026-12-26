#!/usr/bin/env node
/**
 * text-compare.mjs — prove that a clone has exactly the text of the original:
 * nothing lost, nothing invented, nothing reworded.
 *
 * It opens both pages like pixel-compare.mjs does and reads every piece of text
 * in the page: what is on the screen, and what is there but hidden (closed
 * accordions, the phone menu). See lib/text-diff.mjs for the rules.
 *
 * Usage:
 *   npm run compare:text -- --original <url> --clone <url> --slug <slug>
 *
 *   --slug <slug>          write to docs/design-references/<slug>/qa/
 *   --out <dir>            write somewhere else instead
 *   --widths 1440,390      viewport widths (767 and below emulate a phone)
 *   --confirm 3            extra readings of both pages, only when it is no match
 *   --settle 1000          ms to wait before each reading
 *   --drift 6000           up to this many ms more, different for each reading
 *                          (0 for heavy WebGL: without a graphics card each frame
 *                          takes seconds once it starts, and a run takes 10 minutes)
 *   --hide <selector>      leave an element out of both pages (repeatable); recorded
 *   --allow-hidden <text>  hidden text of the clone that you saw on the original
 *                          after a click (repeatable); recorded
 *
 * Exit code: 0 same text · 1 the text differs · 2 could not be settled. A 2 is
 * never a pass.
 *
 * Not read: text inside images, video, canvas and embedded frames. The page
 * title, description, alt texts and labels are listed when they differ, but do
 * not fail the clone. Needs playwright-core, like pixel-compare.mjs.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  CannotMeasure, checkHidden, COMMON_FLAGS, commonOptions, EXIT, LABEL, launchFor, overall, runAsCommand, visit,
} from './lib/page-visit.mjs';
import { judgeText, textOf, toStream } from './lib/text-diff.mjs';

// ---------------------------------------------------------------- read

/** Runs inside the page. Returns its text in document order. */
function readPage(leftOut) {
  const pieces = [];
  const labels = [];
  let frames = 0;
  let boundary = true;
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'TITLE', 'DESC', 'METADATA', 'AUDIO', 'VIDEO', 'CANVAS', 'OBJECT']);
  const styleOf = (element, pseudo) => getComputedStyle(element, pseudo);
  const parentOf = (element) => element.assignedSlot ?? element.parentElement ?? element.getRootNode().host ?? null;
  const page = { x0: 0, x1: innerWidth, y0: -scrollY, y1: Infinity };

  /** The part of the screen where the content of `element` can show. */
  const windows = new Map();
  const windowOf = (element) => {
    if (!element || element === document.body || element === document.documentElement) return page;
    if (windows.has(element)) return windows.get(element);
    const style = styleOf(element);
    let holder = parentOf(element);
    if (style.position === 'fixed') holder = null;
    if (style.position === 'absolute') {
      while (holder && styleOf(holder).position === 'static' && styleOf(holder).transform === 'none') holder = parentOf(holder);
    }
    const area = { ...windowOf(holder) };
    if (!['inline', 'contents'].includes(style.display)) {
      const box = element.getBoundingClientRect();
      for (const [axis, low, high, start, end] of [['overflowX', 'x0', 'x1', box.left, box.right], ['overflowY', 'y0', 'y1', box.top, box.bottom]]) {
        if (style[axis] === 'visible') continue;
        const [from, to] = [Math.max(area[low], start), Math.min(area[high], end)];
        // What a scrollbar can bring into view is not hidden, as long as the scroller itself shows.
        const scrolls = /auto|scroll/.test(style[axis]) && to - from > 1;
        [area[low], area[high]] = scrolls ? [-Infinity, Infinity] : [from, to];
      }
    }
    windows.set(element, area);
    return area;
  };

  const drawn = (element) => {
    while (element && styleOf(element).display === 'contents') element = parentOf(element);
    return !element || element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  // One pixel is the usual size of text kept for screen readers only.
  const inWindow = (box, area) => Math.min(box.right, area.x1) - Math.max(box.left, area.x0) > 1
    && Math.min(box.bottom, area.y1) - Math.max(box.top, area.y0) > 1;

  const add = (text, visible, box) => {
    pieces.push({ text, boundary, visible, x: (box?.left ?? 0) + scrollX, y: (box?.top ?? 0) + scrollY });
    boundary = false;
  };
  const transformed = (text, element) => {
    const how = styleOf(element).textTransform;
    if (how === 'uppercase') return text.toUpperCase();
    if (how === 'lowercase') return text.toLowerCase();
    if (how === 'capitalize') return text.replace(/(^|[\s\p{P}])(\p{L})/gu, (all, before, letter) => before + letter.toUpperCase());
    return text;
  };
  const elementText = (element, text) => {
    const box = element.getBoundingClientRect();
    boundary = true;
    add(transformed(text, element), drawn(element) && inWindow(box, windowOf(parentOf(element))), box);
    boundary = true;
  };

  const pseudo = (element, which) => {
    const style = styleOf(element, which);
    const parts = /counter|url\(/.test(style.content) ? null : style.content.split(' / ')[0].match(/"(?:[^"\\]|\\.)*"/g);
    if (!parts) return;
    const text = parts.map((part) => part.slice(1, -1).replace(/\\(.)/g, '$1')).join('');
    if (text.trim() === '') return;
    const apart = style.display !== 'inline';
    if (apart) boundary = true;
    const shown = style.display !== 'none' && style.visibility === 'visible' && Number(style.opacity) > 0;
    add(style.textTransform === 'uppercase' ? text.toUpperCase() : text, shown && drawn(element), element.getBoundingClientRect());
    if (apart) boundary = true;
  };

  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.data === '') return;
      const element = parentOf(node) ?? node.getRootNode().host;
      if (node.data.trim() === '') { add(' ', true, null); return; }
      const range = document.createRange();
      range.selectNodeContents(node);
      const boxes = [...range.getClientRects()];
      const area = windowOf(element);
      add(transformed(node.data, element), drawn(element) && boxes.some((box) => inWindow(box, area)), boxes[0]);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName.toUpperCase();
    if (SKIP.has(tag) || leftOut.some((selector) => node.matches(selector))) return;
    for (const name of ['alt', 'aria-label', 'title']) {
      if (node.getAttribute(name)?.trim()) labels.push(`${name}: ${node.getAttribute(name).trim().replace(/\s+/g, ' ')}`);
    }
    if (tag === 'BR') { boundary = true; return; }
    if (tag === 'IFRAME') { if (drawn(node)) frames++; return; }
    if (tag === 'INPUT') {
      if (['hidden', 'password', 'checkbox', 'radio', 'file', 'range', 'color'].includes(node.type)) return;
      const text = node.value || node.placeholder;
      if (text) elementText(node, text);
      return;
    }
    if (tag === 'TEXTAREA') {
      if (node.value || node.placeholder) elementText(node, node.value || node.placeholder);
      return;
    }
    if (tag === 'SELECT') {
      // Every option counts as seen: a closed list hides them, but one click shows them all.
      const box = node.getBoundingClientRect();
      const visible = drawn(node) && inWindow(box, windowOf(parentOf(node)));
      for (const option of node.options) { boundary = true; add(option.label, visible, box); }
      boundary = true;
      return;
    }
    const apart = !['inline', 'contents'].includes(styleOf(node).display);
    if (apart) boundary = true;
    pseudo(node, '::before');
    const assigned = tag === 'SLOT' ? node.assignedNodes({ flatten: true }) : [];
    for (const child of node.shadowRoot?.childNodes ?? (assigned.length > 0 ? assigned : node.childNodes)) walk(child);
    pseudo(node, '::after');
    if (apart) boundary = true;
  };
  walk(document.body);
  labels.push(`page title: ${document.title.trim()}`);
  labels.push(`description: ${document.querySelector('meta[name=description]')?.content.trim() ?? ''}`);
  return { pieces, labels, frames };
}

function readText(browser, url, width, index, options) {
  const leftOut = ['astro-dev-toolbar', ...options.hide];
  return visit(browser, url, width, index, options, async (page) => {
    const { pieces, labels, frames } = await page.evaluate(readPage, leftOut);
    return { stream: toStream(pieces), labels, frames };
  });
}

// ---------------------------------------------------------------- compare

/** What only one of two lists has, counting repeats. */
function onlyIn(list, other) {
  const left = [...other];
  return list.filter((item) => {
    const index = left.indexOf(item);
    if (index >= 0) left.splice(index, 1);
    return index < 0;
  });
}

function judgeWidth(entry, all, allowHidden) {
  const streams = (readings) => readings.map((reading) => reading.stream);
  const others = all.filter((other) => other !== entry && !other.reason);
  return judgeText(streams(entry.originals), streams(entry.clones), {
    allowHidden,
    elsewhere: {
      originals: others.flatMap((other) => streams(other.originals)),
      clones: others.flatMap((other) => streams(other.clones)),
    },
  });
}

/** Compare the text of two live pages. Always writes text-report.json, whatever the outcome. */
export async function compareText(input) {
  const options = { widths: [1440, 390], confirm: 3, settle: 1000, drift: 6000, hide: [], allowHidden: [], ...input };
  mkdirSync(options.out, { recursive: true });
  const report = {
    verdict: 'inconclusive',
    original: options.original,
    clone: options.clone,
    comparedAt: new Date().toISOString(),
    settings: { confirm: options.confirm, settle: options.settle, drift: options.drift, hide: options.hide, allowHidden: options.allowHidden },
    widths: [],
  };
  let browser;
  try {
    browser = await launchFor(options);
    report.browser = `chromium ${browser.version()}`;
    const read = (which, entry) => readText(browser, options[which], entry.width, entry[`${which}s`].length, options)
      .then((reading) => { entry[`${which}s`].push(reading); });
    // A width that could not be read keeps its reason and never becomes a pass.
    const attempt = async (entry, task) => {
      try { await task(); } catch (error) {
        if (!(error instanceof CannotMeasure)) throw error;
        entry.reason = error.message;
      }
    };

    // Every width is read before any is judged: hidden text at one may belong to another.
    const all = options.widths.map((width) => ({ width, originals: [], clones: [] }));
    for (const entry of all) {
      await attempt(entry, async () => {
        await read('original', entry);
        await read('clone', entry);
        await read('original', entry);
        checkHidden(options.hide, entry.originals[0], entry.clones[0]);
        if (entry.originals.some(({ stream }) => !stream.visible.includes(true))) throw new CannotMeasure('the original shows no text: nothing to compare');
      });
    }
    for (const text of options.allowHidden) {
      const letters = toStream([{ text }]).char.join('');
      const found = letters && all.some(({ clones }) => clones.some(({ stream }) => stream.char.join('').includes(letters)));
      if (!found) throw new CannotMeasure(`--allow-hidden "${text}" is not in the clone`);
    }
    for (const entry of all) {
      if (entry.reason) continue;
      entry.result = judgeWidth(entry, all, options.allowHidden);
      for (let extra = 0; extra < options.confirm && entry.result.verdict !== 'pass' && !entry.reason; extra++) {
        await attempt(entry, async () => {
          await read('original', entry);
          await read('clone', entry);
          entry.result = judgeWidth(entry, all, options.allowHidden);
        });
      }
    }

    for (const { width, originals, clones, result, reason } of all) {
      if (reason) { report.widths.push({ width, verdict: 'inconclusive', reason }); continue; }
      const [original, clone] = [originals[0], clones[0]];
      writeFileSync(join(options.out, `original-${width}.txt`), `${textOf(original.stream, 0, undefined, '\n')}\n`);
      writeFileSync(join(options.out, `clone-${width}.txt`), `${textOf(clone.stream, 0, undefined, '\n')}\n`);
      report.widths.push({
        width,
        verdict: result.verdict,
        finalUrls: { original: original.finalUrl, clone: clone.finalUrl },
        letters: { original: original.stream.char.length, clone: clone.stream.char.length },
        hiddenLetters: { original: original.stream.visible.filter((seen) => !seen).length, clone: clone.stream.visible.filter((seen) => !seen).length },
        readings: { original: originals.length, clone: clones.length },
        changesByItself: result.changesByItself,
        findings: result.findings,
        labels: { onlyInOriginal: onlyIn(original.labels, clone.labels), onlyInClone: onlyIn(clone.labels, original.labels) },
        framesNotRead: { original: original.frames, clone: clone.frames },
      });
    }
    report.verdict = overall(report.widths.map((entry) => entry.verdict));
  } catch (error) {
    report.reason = error.message;
    if (!(error instanceof CannotMeasure)) throw error;
  } finally {
    await browser?.close();
    writeFileSync(join(options.out, 'text-report.json'), `${JSON.stringify(report, null, 2)}\n`);
  }
  return report;
}

// ---------------------------------------------------------------- command line

const KIND = {
  lost: 'LOST, only the original has it',
  invented: 'INVENTED, only the clone has it',
  changed: 'CHANGED',
  moved: 'MOVED, same text somewhere else',
  spacing: 'SPACE missing or added',
  hidden: 'HIDDEN in the clone, visible in the original',
  shown: 'VISIBLE in the clone, hidden in the original',
  unsettled: 'not settled, the original changes here and never showed this',
  'hidden-extra': 'not settled, hidden in the clone and never seen in the original',
};
const short = (text) => (text.length > 160 ? `${text.slice(0, 157)}…` : text);

function describe(report, out) {
  const lines = [];
  if (report.reason) lines.push(report.reason);
  for (const entry of report.widths) {
    lines.push(`${entry.width}px  ${LABEL[entry.verdict]}`);
    if (entry.reason) { lines.push(`  ${entry.reason}`); continue; }
    lines.push(`  letters: original ${entry.letters.original}, clone ${entry.letters.clone} (readings: ${entry.readings.original} and ${entry.readings.clone})`);
    if (entry.changesByItself.length > 0) lines.push(`  changes by itself: ${short(entry.changesByItself.join(' | '))}`);
    for (const finding of entry.findings.slice(0, 20)) {
      lines.push(`  ${KIND[finding.kind]}  (${finding.onScreen ? `y ${finding.y}` : 'not on the screen'}, after "${finding.after}")`);
      if (finding.original) lines.push(`    original: ${short(finding.original)}`);
      if (finding.clone && finding.clone !== finding.original) lines.push(`    clone:    ${short(finding.clone)}`);
    }
    if (entry.findings.length > 20) lines.push(`  and ${entry.findings.length - 20} more (text-report.json)`);
    const { onlyInOriginal, onlyInClone } = entry.labels;
    if (onlyInOriginal.length + onlyInClone.length > 0) {
      lines.push('  labels that differ (they do not fail the clone):');
      for (const label of onlyInOriginal.slice(0, 5)) lines.push(`    original only  ${short(label)}`);
      for (const label of onlyInClone.slice(0, 5)) lines.push(`    clone only     ${short(label)}`);
      if (Math.max(onlyInOriginal.length, onlyInClone.length) > 5) lines.push('    the rest is in text-report.json');
    }
    if (entry.framesNotRead.original + entry.framesNotRead.clone > 0) lines.push(`  embedded frames, not read: original ${entry.framesNotRead.original}, clone ${entry.framesNotRead.clone}`);
  }
  lines.push('', `${LABEL[report.verdict]}  →  ${out}`);
  if (report.widths.some((entry) => entry.findings?.some((finding) => finding.kind === 'hidden-extra'))) {
    lines.push('Open the hidden text on the original. If it is there after a click, repeat with --allow-hidden "<text>".');
  }
  return lines.join('\n');
}

async function main() {
  const { values } = parseArgs({ options: { ...COMMON_FLAGS, 'allow-hidden': { type: 'string', multiple: true, default: [] } } });
  const options = commonOptions(values, 'compare:text');
  const report = await compareText({ ...options, allowHidden: values['allow-hidden'] });
  console.log(describe(report, options.out));
  return EXIT[report.verdict];
}

runAsCommand(import.meta.url, main);
