#!/usr/bin/env node
/**
 * platform.mjs — which platform made a page (Webflow, Framer, WordPress), which
 * recipe to follow, and what to look out for on this page. Later, prove that the
 * clone no longer uses anything of the original.
 *
 * Usage:
 *   npm run platform -- --original <url> --slug <slug>          before cloning
 *   npm run platform -- --original <url> --clone <url>          does the clone stand alone?
 *
 *   --slug <slug>     write docs/research/<slug>/platform.json
 *   --out <dir>       write it somewhere else instead
 *   --settle 1000     ms to wait before reading each page
 *
 * Exit code: 0 the platform has a recipe, or the clone stands alone · 1 the clone
 * still uses the original · 2 no recipe for this page, or it could not be read.
 *
 * With --clone it looks for files the clone loads from the original or from where
 * its platform keeps them, for the original's own scripts (analytics, chat), and
 * for forms that would send a visitor's data to the original's owner. A clone can
 * look perfect with all of these. It never submits a form, so a form sent by a
 * script is only seen for Webflow, whose script and address are known.
 *
 * It opens pages as an ordinary visitor and does not get around a login or a
 * block. Needs playwright-core.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { CannotMeasure, EXIT, isBotCheck, launch, numberOption, REPO_ROOT, runAsCommand, visit } from './lib/page-visit.mjs';
import { leftovers, PLATFORMS, rankSwitches, readSrcset, widthsToCompare } from './lib/platforms.mjs';

const RECIPES = '.claude/skills/clone-website/references';
const WIDTHS = [1440, 390];
const FILES = new Set(['stylesheet', 'image', 'media', 'font', 'script']);
const WEBFLOW_FORMS = 'https://webflow.com/api/v1/form/';

// ---------------------------------------------------------------- read one page

/** Runs in the page. `sheets` are the stylesheets it loaded, `html` what the server sent. */
function readHere({ html, sheets, selectors }) {
  // What a script takes away on arrival, such as the class that hides an element, is only in the server's HTML.
  let sent = null;
  try { sent = new DOMParser().parseFromString(html, 'text/html'); } catch { /* the page forbids it */ }
  const counts = Object.fromEntries(selectors.map((selector) => [selector, Math.max(document.querySelectorAll(selector).length, sent?.querySelectorAll(selector).length ?? 0)]));

  // Which media queries hold rules that something on this page uses.
  const used = {};
  const known = new Map();
  const matches = (selector) => {
    if (!known.has(selector)) {
      const plain = selector.replace(/(?<!\\)::?(?!is\b|where\b|not\b|has\b)[a-z-]+(?:\([^()]*\))?/gi, '');
      let hit = true;
      try { hit = document.querySelector(plain) !== null; } catch { /* only a pseudo-class is left: it counts */ }
      known.set(selector, hit);
    }
    return known.get(selector);
  };
  const weigh = (rules, media, inside) => {
    for (const rule of rules) {
      let hit = inside;
      if (rule.selectorText) hit = rule.selectorText.includes('&') ? inside : matches(rule.selectorText);
      if (hit && rule.style && !(rule instanceof CSSFontFaceRule)) for (const query of media) used[query] = (used[query] ?? 0) + 1;
      if (rule.cssRules) weigh(rule.cssRules, rule instanceof CSSMediaRule ? [...media, rule.media.mediaText] : media, hit);
    }
  };
  const addresses = [];
  const note = (text, base) => {
    for (const [, , address] of text.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/g)) if (URL.canParse(address, base)) addresses.push(new URL(address, base).href);
  };
  const links = [...document.querySelectorAll('link[rel~=stylesheet]')];
  for (const { url, text } of sheets) {
    const media = links.find((link) => link.href === url)?.media;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    weigh(sheet.cssRules, media ? [media] : [], false);
    note(text, url);
  }
  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
    if (sheet.href) continue;
    weigh(sheet.cssRules, sheet.media.mediaText ? [sheet.media.mediaText] : [], false);
    for (const rule of sheet.cssRules) note(rule.cssText, document.baseURI);
  }

  const srcsets = [];
  const forms = [];
  const walk = (root) => {
    for (const element of root.querySelectorAll('*')) {
      if (element.shadowRoot) walk(element.shadowRoot);
      const add = (value) => { if (value?.trim() && URL.canParse(value, document.baseURI)) addresses.push(new URL(value, document.baseURI).href); };
      if (element.matches('img, source, video, audio, track, script, embed, image, use, input')) for (const name of ['src', 'data-src', 'data-lazy-src', 'href', 'xlink:href']) add(element.getAttribute(name));
      if (element.matches('link:is([rel~=stylesheet], [rel~=icon], [rel=apple-touch-icon], [rel=preload], [rel=modulepreload], [rel=manifest])')) add(element.getAttribute('href'));
      for (const name of ['srcset', 'data-srcset', 'data-lazy-srcset', 'imagesrcset']) if (element.hasAttribute(name)) srcsets.push(element.getAttribute(name));
      add(element.getAttribute('data-bg'));
      note(element.getAttribute('style') ?? '', document.baseURI);
      const sends = element.matches('form') ? element.getAttribute('action') : element.getAttribute('formaction');
      if (sends?.trim() && URL.canParse(sends, document.baseURI)) forms.push(new URL(sends, document.baseURI).href);
    }
  };
  walk(document);

  const json = (text) => { try { return JSON.parse(text); } catch { return null; } };
  return {
    title: document.title.trim(),
    empty: !document.body?.innerText.trim() && !document.querySelector('img, svg, video, canvas'),
    counts, used: Object.entries(used), addresses, srcsets, forms, base: document.baseURI,
    // The platform's own list of widths, where it leaves one in the page.
    framer: json(document.getElementById('__framer__breakpoints')?.textContent)?.map(({ mediaQuery }) => mediaQuery) ?? [],
    elementor: Object.values(window.elementorFrontendConfig?.responsive?.activeBreakpoints ?? {}).map(({ value, direction }) => `(${direction}-width: ${value}px)`),
    collapse: document.querySelector('.w-nav')?.getAttribute('data-collapse') ?? null,
    webflowSite: document.documentElement.getAttribute('data-wf-site') !== null && document.querySelector('.w-form form') !== null,
    inline: [...document.scripts].filter((script) => !script.src).map((script) => script.text).join('\n'),
  };
}

/** One visit at each width. Adds up what both saw. */
async function readPage(browser, url, settle) {
  const selectors = Object.values(PLATFORMS).flatMap(({ marks, watch }) => [...marks, ...watch.map(([selector]) => selector)]);
  const seen = [];
  for (const width of WIDTHS) {
    const files = new Set();
    const sheets = [];
    const scripts = [];
    const prepare = (page) => {
      page.on('request', (request) => {
        // What an embedded map or video loads for itself is not the page's.
        if (FILES.has(request.resourceType()) && request.frame() === page.mainFrame()) files.add(request.url());
      });
      page.on('response', (response) => {
        const type = response.request().resourceType();
        const list = { stylesheet: sheets, script: scripts }[type];
        if (list && response.ok() && response.request().frame() === page.mainFrame()) list.push(response.text().then((text) => ({ url: response.url(), text }), () => ({ url: response.url(), text: '', lost: true })));
      });
    };
    seen.push(await visit(browser, url, width, 0, { settle, drift: 0, hide: [], linksOnly: true, prepare }, async (page, size, response) => {
      const html = await response?.text().catch(() => '') ?? '';
      const loaded = await Promise.all(sheets);
      const here = await page.evaluate(readHere, { html, sheets: loaded, selectors });
      if (isBotCheck(here.title)) throw new CannotMeasure(`${url} answers with a bot check ("${here.title}")`);
      if (here.empty) throw new CannotMeasure(`${url} shows nothing`);
      const code = `${(await Promise.all(scripts)).map(({ text }) => text).join('\n')}\n${here.inline}`;
      const forms = here.webflowSite && code.includes(WEBFLOW_FORMS) ? [...here.forms, WEBFLOW_FORMS] : here.forms;
      const named = here.srcsets.flatMap(readSrcset).filter((address) => URL.canParse(address, here.base)).map((address) => new URL(address, here.base).href);
      return { ...here, forms, files: [...files, ...here.addresses, ...named], unread: loaded.filter(({ lost }) => lost).map((sheet) => sheet.url) };
    }));
  }
  const all = (name) => [...new Set(seen.flatMap((visited) => visited[name]))];
  return {
    finalUrl: seen[0].finalUrl,
    count: (selector) => Math.max(...seen.map(({ counts }) => counts[selector])),
    used: seen.flatMap(({ used }) => used), files: all('files'), forms: all('forms'), unread: all('unread'),
    declared: [...all('framer'), ...all('elementor')], collapse: seen[0].collapse,
  };
}

// ---------------------------------------------------------------- the platform

/** The menu's own words for the width at which it folds into a button. */
const FOLDS = { all: 'at every width', medium: 'up to 991px', small: 'up to 767px', tiny: 'up to 479px', none: 'at no width' };

/** What made the page, where the layout changes, and which traps of the recipe are on it. */
export async function findPlatform(browser, { original, settle = 1000 }) {
  const page = await readPage(browser, original, settle);
  const platforms = Object.values(PLATFORMS).filter(({ marks }) => marks.some((mark) => page.count(mark) > 0)).map(({ name, recipe, marks, watch }) => ({
    name,
    recipe: `${RECIPES}/${recipe}`,
    marks: marks.filter((mark) => page.count(mark) > 0),
    watch: watch.map(([selector, trap]) => ({ trap, count: page.count(selector), selector })).filter(({ count }) => count > 0),
  }));
  const inUse = rankSwitches(page.used);
  // Its own settings are exact. Otherwise the widths that carry most of the rules this page uses; the rest are details.
  const declared = rankSwitches(page.declared.map((query) => [query, 1])).map(({ width }) => width);
  const main = declared.length > 0 ? declared : inUse.filter(({ rules }) => rules >= inUse[0].rules / 10).slice(0, 4).map(({ width }) => width);
  main.sort((a, b) => b - a);
  const notes = page.unread.map((url) => `the stylesheet ${url} could not be read, so a width may be missing`);
  if (page.collapse) notes.push(`the menu becomes a button ${FOLDS[page.collapse] ?? `(data-collapse="${page.collapse}")`}`);
  return {
    verdict: platforms.length > 0 ? 'pass' : 'inconclusive',
    original, finalUrl: page.finalUrl, readAt: new Date().toISOString(), platforms,
    layoutChangesAt: main, from: declared.length > 0 ? 'the settings of the platform' : 'the stylesheets',
    otherWidths: inUse.map(({ width }) => width).filter((width) => !main.includes(width)),
    compareAt: widthsToCompare(main), notes,
  };
}

/** Does the clone still use anything of the original? */
export async function checkClone(browser, { original, clone, settle = 1000 }) {
  const [here, there] = [new URL(clone).host, new URL(original).host];
  if (here === there) throw new CannotMeasure(`the clone is served by the original's own host (${here}), so their files cannot be told apart`);
  const theirs = await readPage(browser, original, settle);
  const ours = await readPage(browser, clone, settle);
  const { problems, shared } = leftovers(ours, theirs, theirs.finalUrl);
  return { verdict: problems.length > 0 ? 'fail' : 'pass', problems, shared };
}

// ---------------------------------------------------------------- command line

function describePlatform(result, { slug }) {
  const lines = [];
  for (const { name, recipe, marks, watch } of result.platforms) {
    lines.push(`${name}  →  ${recipe}`, `  known by: ${marks.join(', ')}`);
    if (watch.length > 0) lines.push('  on this page, see the recipe for each:', ...watch.map(({ trap, count }) => `    ${trap} (${count})`));
  }
  if (result.platforms.length === 0) lines.push('Not Webflow, Framer or WordPress, or it hides it: no recipe. Follow the general steps.');
  lines.push(result.layoutChangesAt.length > 0
    ? `The layout changes just above ${result.layoutChangesAt.map((width) => `${width}px`).join(', ')} (from ${result.from})`
    : 'No width was found at which the layout changes');
  if (result.otherWidths.length > 0) lines.push(`  details also at: ${result.otherWidths.slice(0, 12).join(', ')}`);
  for (const note of result.notes) lines.push(`Note: ${note}`);
  lines.push('When the clone is done, compare it on both sides of each change:',
    `  npm run compare -- --original ${result.original} --clone <clone-url> --slug ${slug ?? '<slug>'} --widths ${result.compareAt.join(',')}`);
  return lines.join('\n');
}

function describeClone({ verdict, problems, shared }) {
  const lines = [];
  for (const kind of new Set(problems.map((problem) => problem.kind))) {
    const urls = problems.filter((problem) => problem.kind === kind).map(({ url }) => url);
    lines.push(`${kind} (${urls.length}):`, ...urls.slice(0, 15).map((url) => `  ${url.slice(0, 200)}`));
    if (urls.length > 15) lines.push(`  and ${urls.length - 15} more`);
  }
  if (shared.length > 0) lines.push(`Note: it loads public libraries from ${shared.join(', ')}. That is allowed; check the licence of any font.`);
  lines.push('', verdict === 'pass' ? '✅ the clone uses nothing of the original' : '❌ the clone still uses the original');
  return lines.join('\n');
}

async function main() {
  const { values } = parseArgs({
    options: { original: { type: 'string' }, clone: { type: 'string' }, slug: { type: 'string' }, out: { type: 'string' }, settle: { type: 'string', default: '1000' } },
  });
  if (!values.original) throw new CannotMeasure('usage: npm run platform -- --original <url> [--slug <slug> | --clone <url>]');
  for (const name of ['original', 'clone']) if (values[name] && !URL.canParse(values[name])) throw new CannotMeasure(`--${name}: "${values[name]}" is not an address`);
  if (values.slug && !/^[a-z0-9][a-z0-9-]*$/.test(values.slug)) throw new CannotMeasure(`not a slug: ${values.slug}`);
  const input = { ...values, settle: numberOption('settle', values.settle, 0) };
  const browser = await launch();
  try {
    if (values.clone) {
      const result = await checkClone(browser, input);
      console.log(describeClone(result));
      return EXIT[result.verdict];
    }
    const result = await findPlatform(browser, input);
    console.log(describePlatform(result, values));
    const out = values.out ? resolve(values.out) : values.slug && join(REPO_ROOT, 'docs/research', values.slug);
    if (out) {
      mkdirSync(out, { recursive: true });
      writeFileSync(join(out, 'platform.json'), `${JSON.stringify(result, null, 2)}\n`);
      console.log(`→  ${join(out, 'platform.json')}`);
    }
    return EXIT[result.verdict];
  } finally {
    await browser.close();
  }
}

runAsCommand(import.meta.url, main);
