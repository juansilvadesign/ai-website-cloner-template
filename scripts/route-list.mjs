#!/usr/bin/env node
/**
 * route-list.mjs — list every page of a site before cloning it, so that none is
 * forgotten, and later prove that the list and the clone still have them all.
 *
 * It opens the site's pages one by one, as a visitor: scrolls, follows the links,
 * and presses the buttons, because some pages have no link to them. It also reads
 * the sitemap. See lib/routes.mjs for the rules.
 *
 * Usage:
 *   npm run routes -- --original <url> --slug <slug>           make the list
 *   npm run routes -- --slug <slug>                            is it still complete?
 *   npm run routes -- --slug <slug> --update                   make it again, same decisions
 *   npm run routes -- --slug <slug> --clone <url of its home>  does the clone have every page?
 *
 *   --slug <slug>             the list is docs/research/<slug>/routes.json
 *   --out <dir>               keep the list somewhere else instead
 *   --skip "/blog/*: <why>"   leave pages out (repeatable); not opened, recorded
 *   --include /hidden-page    a page nothing links to, or one robots.txt asks
 *                             robots not to open (repeatable); recorded
 *   --max 200                 how many addresses to open
 *   --settle 500              ms to wait before reading each page
 *
 * Exit code: 0 complete · 1 a page is missing from the list or from the clone ·
 * 2 could not be settled. A 2 is never a pass: each address it names was not
 * seen, so fix the reason, or decide with --skip.
 *
 * It never signs in, never gets around a block, never touches a form, and lets
 * nothing be sent by a button it presses. A page that asks for a login is listed
 * as left out. Not found: pages that only a login, a form or a search leads to,
 * and anything pressable that neither is a button nor shows the hand pointer.
 * Needs playwright-core.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { CannotMeasure, EXIT, launch, numberOption, REPO_ROOT, runAsCommand, visit } from './lib/page-visit.mjs';
import { compareLists, localPath, matches, mayOpen, readLink, readRobots, readSitemap, readSkip } from './lib/routes.mjs';

const NOWHERE = 'route-list-page-that-does-not-exist';
const DESKTOP = 1440;
const PHONE = 390;
const MAX_PRESSES = 150;
const MAX_MORE = 30;
const MAX_SITEMAPS = 50;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const letters = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

// ---------------------------------------------------------------- read one page

/** Runs in the page: every address it leads to. `hint` marks what only search engines are told. */
function linksHere() {
  const found = [];
  const add = (href, hint) => {
    if (href?.trim() && URL.canParse(href, document.baseURI)) found.push({ href: new URL(href, document.baseURI).href, hint });
  };
  const walk = (root) => {
    for (const element of root.querySelectorAll('*')) {
      if (element.shadowRoot) walk(element.shadowRoot);
      const isLink = element.matches('a, area');
      const href = isLink ? element.getAttribute('href') ?? element.getAttribute('xlink:href') : element.getAttribute('data-href');
      add(href);
      if (element.matches('link[rel~=next][href], link[rel~=prev][href], link[rel~=alternate][hreflang][href]')) add(element.href, true);
      // location.href='/x' or router.push('/x') written in the HTML.
      for (const [, path] of (element.getAttribute('onclick') ?? '').matchAll(/['"`]((?:https?:\/)?\/[^'"`\s]*)['"`]/g)) add(path);
    }
  };
  walk(document);
  return found;
}

/**
 * Runs in the page: whatever a visitor can press that is not a plain link. Many
 * sites have pages that only a button leads to. `nth` tells equal ones apart and
 * survives a reload, so it counts them all, also the ones already open.
 */
function pressablesHere() {
  const more = /^\s*(?:(?:carregar|ver|mostrar|exibir|load|show|view|see)\s+(?:mais|more|todos|todas|all)\b|(?:mais|more|older)\s+posts\b)/i;
  const list = [];
  const names = {};
  const pointer = (element) => element && getComputedStyle(element).cursor === 'pointer';
  const walk = (root) => {
    for (const element of root.querySelectorAll('*')) {
      if (element.shadowRoot) walk(element.shadowRoot);
      // Forms are never touched.
      if (element.matches('input, select, textarea, label, option') || element.closest('form')) continue;
      const leads = element.closest('a[href], area[href]')?.getAttribute('href') ?? '';
      const isLink = leads !== '' && !/^(?:#$|javascript:)/i.test(leads);
      const declared = element.matches('summary, [aria-expanded], [aria-haspopup]:not([aria-haspopup="false"])');
      const button = element.matches('button, a, [role=button], [role=link], [role=tab], [role=menuitem], [onclick]')
        || (!element.closest('button, a, summary, label, [role=button]') && pointer(element) && !pointer(element.parentElement));
      // A link is followed like any other; the pointer over it may still open a menu.
      if (isLink ? !declared : !declared && !button) continue;
      const text = element.textContent.trim().replace(/\s+/g, ' ');
      const name = `${element.tagName} ${text.slice(0, 60)} ${element.getAttribute('aria-label') ?? ''}`;
      const nth = names[name] = (names[name] ?? 0) + 1;
      if (element.disabled || element.getAttribute('aria-expanded') === 'true' || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const id = `${name} ${nth}`;
      element.setAttribute('data-route-list', list.length);
      list.push({ id, name, index: list.length, declared, loads: !isLink && text.length < 60 && more.test(text), hover: isLink, everywhere: Boolean(element.closest('header, nav, footer')) });
    }
  };
  for (const element of document.querySelectorAll('[data-route-list]')) element.removeAttribute('data-route-list');
  walk(document);
  return list;
}

async function collect(page, links) {
  const before = links.size;
  for (const frame of page.frames()) {
    // A frame of another site refuses or answers with its own links; those are outside anyway.
    for (const { href, hint } of await frame.evaluate(linksHere).catch(() => [])) {
      if (!links.has(href) || !hint) links.set(href, { href, hint: hint ?? false });
    }
  }
  return links.size > before;
}

/** Scroll to the end until the page stops growing. */
async function reachTheEnd(page, wait) {
  let last = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let i = 0; i < MAX_MORE; i++) {
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await sleep(wait);
    const now = await page.evaluate(() => document.documentElement.scrollHeight);
    if (now <= last) return true;
    last = now;
  }
  return false;
}

/**
 * Press everything that can be pressed. `pressed` remembers the site's own menu,
 * so it is pressed once and not on every page.
 */
async function pressEverything(page, links, pressed, unsettled, wait) {
  const address = page.url();
  const done = new Set();
  const inert = new Map();
  const record = (url) => { if (/^http/.test(url)) links.set(url, { href: url, hint: false }); };
  // Nothing may be sent by pressing, except by a button that says it opens or loads something.
  let maySend = false;
  await page.route('**/*', (route) => (maySend || ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort()));
  const onTab = async (tab) => {
    await tab.waitForLoadState('domcontentloaded', { timeout: 5000 }).catch(() => {});
    record(tab.url());
    await tab.close().catch(() => {});
  };
  page.context().on('page', onTab);
  for (let presses = 0; ; presses++) {
    const next = (await page.evaluate(pressablesHere))
      // Forty "Add to cart" are all alike: when five equal ones in a row did nothing, the others are left alone.
      .find(({ id, name, everywhere }) => !done.has(id) && !(everywhere && pressed.has(id)) && (inert.get(name) ?? 0) < 5);
    if (!next) return;
    if (presses >= MAX_PRESSES) { unsettled.push(`has more than ${MAX_PRESSES} things to press; the rest was not pressed`); return; }
    done.add(next.id);
    if (next.everywhere) pressed.add(next.id);
    maySend = next.declared || next.loads;
    const target = page.locator(`[data-route-list="${next.index}"]`).first();
    let useful = false;
    for (let press = 0; ; press++) {
      if (next.loads && press >= MAX_MORE) { unsettled.push(`still loaded more after ${MAX_MORE} clicks`); break; }
      if (next.hover) await target.hover({ timeout: 1000 }).catch(() => {});
      // Something may lie on top of it, such as the menu opened before.
      else await target.click({ timeout: 1000, noWaitAfter: true }).catch(() => target.evaluate((element) => element.click(), null, { timeout: 1000 }).catch(() => {}));
      await sleep(next.loads ? 800 : 250);
      const grew = await collect(page, links).catch(() => false);
      useful ||= grew || page.url() !== address;
      if (!next.loads || !grew || page.url() !== address || !(await target.isVisible().catch(() => false))) break;
    }
    inert.set(next.name, useful ? 0 : (inert.get(next.name) ?? 0) + 1);
    if (page.url() !== address) {
      record(page.url());
      const back = await page.goto(address, { waitUntil: 'load', timeout: 60_000 }).then(() => true, () => false);
      if (!back) { unsettled.push('could not be opened again after a button led away; the rest was not pressed'); return; }
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
      await reachTheEnd(page, wait);
    }
  }
}

function readPage(browser, url, width, { settle, pressed }) {
  return visit(browser, url, width, 0, { settle, drift: 0, hide: [], linksOnly: true }, async (page, size, response) => {
    const type = response?.headers()['content-type'] ?? 'text/html';
    if (!/html/.test(type)) return { at: page.url(), file: true, links: [], unsettled: [] };
    const at = page.url();
    const what = await page.evaluate(() => {
      const heading = [...document.querySelectorAll('h1')].find((h1) => h1.textContent.trim());
      return {
        title: document.title.trim(),
        heading: heading?.textContent.trim().replace(/\s+/g, ' ') ?? '',
        text: document.body?.innerText.trim() ?? '',
        password: [...document.querySelectorAll('input[type=password]')].some((input) => input.checkVisibility({ visibilityProperty: true, opacityProperty: true })),
      };
    });
    const links = new Map();
    const unsettled = [];
    await collect(page, links);
    if (!(await reachTheEnd(page, settle))) unsettled.push(`still grew after scrolling to the end ${MAX_MORE} times`);
    await collect(page, links);
    await pressEverything(page, links, pressed, unsettled, settle);
    return { at, ...what, links: [...links.values()], unsettled };
  });
}

/** One address: the page, or why there is none. Something passing gets a second chance. */
async function open(browser, url, width, options) {
  for (let attempt = 0; ; attempt++) {
    try {
      const page = await readPage(browser, url, width, options);
      const checking = /^(?:just a moment|attention required|access denied|verifying you are human|checking your browser|vercel security checkpoint)/i.test(page.title ?? '');
      return checking ? { refused: `answers with a bot check ("${page.title}")` } : page;
    } catch (error) {
      if (/Download is starting/.test(error.message)) return { file: true, at: url, links: [], unsettled: [] };
      if (error.status === 404 || error.status === 410) return { missing: `answers HTTP ${error.status}` };
      if (error.status === 401) return { login: 'answers HTTP 401, it asks for a login' };
      if (error.status === 403 || error.status === 429 || error.status === 451) return { refused: `answers HTTP ${error.status}` };
      if (attempt > 0) return { refused: error.message.split('\n')[0] };
      await sleep(2000);
    }
  }
}

/** Does it say the same as an address that does not exist? Such a site answers 200 to anything. */
const sameAs = (page, nowhere) => Boolean(nowhere?.text) && page.title === nowhere.title && letters(page.text) === letters(nowhere.text);

// ---------------------------------------------------------------- the whole site

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) return { status: response.status };
  const body = Buffer.from(await response.arrayBuffer());
  return { text: (body[0] === 0x1f && body[1] === 0x8b ? gunzipSync(body) : body).toString('utf8') };
}

async function readSitemaps(home, named, notes) {
  const usual = ['/sitemap.xml', '/sitemap_index.xml', '/wp-sitemap.xml', '/sitemap-index.xml'].map((path) => new URL(path, home).href);
  const queue = [...new Set([...named.map((url) => new URL(url, home).href), ...usual])];
  const expected = new Set(named.map((url) => new URL(url, home).href));
  const addresses = [];
  const unsettled = [];
  const seen = new Set();
  for (let url = queue.shift(); url; url = queue.shift()) {
    if (seen.has(url)) continue;
    if (seen.size >= MAX_SITEMAPS) { unsettled.push(`more than ${MAX_SITEMAPS} sitemaps; the rest was not read`); break; }
    seen.add(url);
    const answer = await download(url).catch((error) => ({ status: error.message }));
    const sitemap = answer.text === undefined ? null : readSitemap(answer.text);
    if (!sitemap) {
      if (expected.has(url)) unsettled.push(`the sitemap ${url} could not be read (${answer.status ?? 'it is not a sitemap'})`);
      continue;
    }
    if (!sitemap.index) { addresses.push(...sitemap.urls); continue; }
    for (const child of sitemap.urls) { expected.add(child); queue.push(child); }
  }
  notes.push(addresses.length > 0 ? `the sitemap has ${addresses.length} addresses` : 'no sitemap: only what the pages themselves lead to was found');
  return { addresses, unsettled };
}

/** Every page of the site: `routes` to clone, and `left` out with the reason for each. */
export async function findRoutes(browser, input) {
  const options = { max: 200, settle: 500, skip: [], include: [], known: [], ...input, pressed: new Set() };
  const notes = [];
  const unsettled = [];
  const entries = new Map();
  const queue = [];
  const outside = new Map();
  const wanted = new Set();

  const start = await open(browser, options.original, DESKTOP, options);
  const problem = start.missing ?? start.login ?? start.refused ?? (start.file ? 'is a file, not a page' : null);
  if (problem) throw new CannotMeasure(`${options.original} ${problem}`);
  const asked = readLink(options.original, options.original, options.original);
  const home = start.at;
  const first = readLink(home, home, home);
  if (start.password && readLink(home, home, options.original).key !== asked.key) throw new CannotMeasure(`${options.original} asks for a login`);

  const robots = await download(new URL('/robots.txt', home)).catch(() => ({}));
  const { rules, sitemaps } = readRobots(/<html/i.test(robots.text ?? '') ? '' : robots.text ?? '');
  const nowhere = await open(browser, new URL(`/${NOWHERE}`, home).href, DESKTOP, options);

  const add = (href, base, from, { byHand = false, hint = false } = {}) => {
    const link = readLink(href, base, home);
    if (link.kind === 'outside') outside.set(link.host, (outside.get(link.host) ?? 0) + 1);
    if (link.kind !== 'page' || link.bare.endsWith(`/${NOWHERE}`)) return;
    // Remembered even when known already: a page that is linked must be there.
    if (from) wanted.add(link.key);
    if (entries.has(link.key)) return;
    const entry = { path: link.key, url: link.url, from, bare: link.bare, group: link.group, hint };
    entries.set(link.key, entry);
    const skip = options.skip.find(({ pattern }) => matches(pattern, link.key));
    const { pathname, search } = new URL(link.url);
    if (skip) Object.assign(entry, { state: 'skip', why: skip.why, pattern: skip.pattern });
    else if (!byHand && !mayOpen(rules, pathname + search)) Object.assign(entry, { state: 'robots', why: 'robots.txt asks robots not to open it', undecided: true });
    else queue.push(entry);
    // Is ?id=5 another page, or the same one in another state? The bare address tells.
    if (link.group && !entries.has(link.bare)) add(new URL(link.bare, home).href, home, null, { byHand });
  };

  const settle = (entry, page) => {
    const failure = page.refused ?? page.missing ?? page.login;
    if (failure) {
      Object.assign(entry, { state: page.refused ? 'refused' : page.missing ? 'missing' : 'login', why: failure, undecided: Boolean(page.refused) });
      return;
    }
    if (page.file) { Object.assign(entry, { state: 'file', why: 'is a file, not a page' }); return; }
    const end = readLink(page.at, page.at, home);
    if (end.kind !== 'page') { Object.assign(entry, { state: 'outside', why: `leads to another site, ${new URL(page.at).host}` }); return; }
    const from = `a redirect from ${entry.path}`;
    if (end.key !== entry.path && end.bare !== entry.path) {
      const asks = page.password && !start.password;
      Object.assign(entry, asks ? { state: 'login', why: `asks for a login, at ${end.key}` } : { state: 'redirect', why: `leads to ${end.key}` });
      if (entry.from) add(page.at, page.at, from);
    } else if (entry !== entries.get(first.key) && sameAs(page, nowhere)) {
      Object.assign(entry, { state: 'missing', why: 'answers the same as an address that does not exist' });
      return;
    } else {
      Object.assign(entry, { state: 'page', title: page.title, heading: page.heading });
      for (const reason of page.unsettled) unsettled.push(`${entry.path} ${reason}`);
    }
    for (const { href, hint } of page.links) add(href, page.at, entry.path, { hint });
  };

  add(home, home, 'the address you gave', { byHand: true });
  // Before any link: what a person names is opened even if robots.txt asks robots not to.
  for (const path of options.include) add(path, home, 'named by hand', { byHand: true });
  settle(entries.get(first.key), start);
  queue.splice(queue.indexOf(entries.get(first.key)), 1);
  add('/', home, null);
  const phone = await open(browser, home, PHONE, { ...options, pressed: new Set() });
  if (phone.links) for (const { href, hint } of phone.links) add(href, phone.at, `${first.key} on a phone`, { hint });
  else unsettled.push(`${first.key} could not be read on a phone: ${phone.refused ?? phone.missing ?? phone.login}`);
  const sitemap = await readSitemaps(home, sitemaps, notes);
  unsettled.push(...sitemap.unsettled);
  for (const url of sitemap.addresses) add(url, home, 'the sitemap');
  for (const { path, url } of options.known) add(url ?? path, home, 'the list');

  let count = 1;
  for (let entry = queue.shift(); entry; entry = queue.shift()) {
    if (count >= options.max) { Object.assign(entry, { state: 'unopened', why: `not opened, --max ${options.max} was reached`, undecided: true }); continue; }
    count++;
    options.onPage?.(entry.path, count, queue.length);
    settle(entry, await open(browser, entry.url, DESKTOP, options));
  }

  // A query that changes the title or the heading makes other pages; else it is a state of one page.
  const all = [...entries.values()];
  const states = {};
  for (const group of new Set(all.map((entry) => entry.group).filter(Boolean))) {
    const members = all.filter((entry) => entry.group === group && entry.state === 'page');
    const bare = entries.get(members[0]?.bare);
    if (!members.length || bare.state !== 'page' || members.some((entry) => entry.title !== bare.title || entry.heading !== bare.heading)) continue;
    wanted.add(bare.path);
    for (const entry of members) {
      Object.assign(entry, { state: 'state', why: `is ${bare.path} in another state` });
      (states[bare.path] ??= []).push(entry.path.slice(entry.path.indexOf('?')));
    }
  }

  // An address only we asked for (the bare one of a query, the root) says nothing when it is not there.
  const named = all.filter((entry) => wanted.has(entry.path) || (entry.path === '/' && entry.state === 'page'));
  const byPath = (a, b) => (a.path < b.path ? -1 : 1);
  const taken = new Set();
  const routes = named.filter((entry) => entry.state === 'page').sort(byPath).map(({ path, url, title, heading, from }) => ({
    path, url, local: `/${options.slug}/${localPath(path, taken)}`, title, heading, from: from ?? 'the root of the site', ...(states[path] && { states: states[path] }),
  }));
  const left = named.filter((entry) => !['page', 'state'].includes(entry.state)).sort(byPath)
    .map(({ path, state, why, undecided, from }) => ({ path, state, why, from, ...(undecided && { undecided }) }));
  for (const { pattern } of options.skip) {
    if (!all.some((entry) => entry.pattern === pattern)) notes.push(`--skip "${pattern}" matches nothing`);
  }
  if (all.some((entry) => entry.state === 'skip')) notes.push('what only a skipped page links to was not seen');
  const base = new URL(home).host.replace(/^www\./, '');
  const relatives = [...outside.keys()].filter((host) => host.endsWith(`.${base}`));
  if (relatives.length > 0) notes.push(`it links to other sites of the same owner, not listed: ${relatives.join(', ')}`);
  return { home, routes, left, unsettled, notes, opened: count };
}

// ---------------------------------------------------------------- the clone

/** Does the clone at `clone` have every page of the list, and do its links stay inside it? */
export async function checkClone(browser, list, { clone, settle = 500, onPage }) {
  const base = new URL(clone);
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  const inside = (url) => new URL(url).host === base.host && `${new URL(url).pathname}/`.startsWith(base.pathname);
  const options = { settle, pressed: new Set() };
  const problems = [];
  const undecided = [];
  const nowhere = await open(browser, new URL(NOWHERE, base).href, DESKTOP, options);
  if (nowhere.refused) throw new CannotMeasure(`the clone could not be opened: ${nowhere.refused}`);
  const answers = new Map();
  const isThere = async (url) => {
    if (!answers.has(url)) answers.set(url, await fetch(url, { signal: AbortSignal.timeout(20_000) }).then((response) => response.ok, () => false));
    return answers.get(url);
  };
  const listed = new Map(list.routes.map((route) => [route.path, route]));

  for (const [index, route] of list.routes.entries()) {
    const local = route.local.replace(/^\/[^/]+\//, '');
    const url = new URL(local, base).href;
    onPage?.(route.path, index + 1, list.routes.length - index - 1);
    const page = await open(browser, url, DESKTOP, options);
    const report = (kind, detail) => problems.push({ path: route.path, local: url, kind, detail });
    if (page.refused) { undecided.push({ path: route.path, why: page.refused }); continue; }
    if (page.missing || page.login || page.file) { report('missing', page.missing ?? page.login ?? 'is a file, not a page'); continue; }
    if (readLink(page.at, page.at, url).key !== readLink(url, url, url).key) { report('missing', `leads to ${page.at}`); continue; }
    if (local !== '' && sameAs(page, nowhere)) { report('missing', 'answers the same as an address that does not exist'); continue; }
    const other = (name) => route[name] !== undefined && letters(route[name]) !== letters(page[name]);
    if (other('title') && other('heading')) report('another page', `"${page.title}", heading "${page.heading}"; the original is "${route.title}", heading "${route.heading}"`);

    for (const { href, hint } of page.links) {
      if (hint) continue;
      const original = readLink(href, url, list.original);
      if (original.kind === 'page' && listed.has(original.key)) { report('link to the original', href); continue; }
      const link = readLink(href, url, base.href);
      if (link.kind !== 'page') continue;
      if (!inside(link.url)) report('link out of the clone', href);
      else if (!(await isThere(link.url))) report('broken link', href);
    }
  }
  return { verdict: problems.length > 0 ? 'fail' : undecided.length > 0 ? 'inconclusive' : 'pass', problems, undecided };
}

// ---------------------------------------------------------------- command line

function printList({ routes, left, notes, unsettled }) {
  const lines = [`${routes.length} ${routes.length === 1 ? 'page' : 'pages'} to clone`];
  for (const { path, local, title, states } of routes) lines.push(`  ${path}  →  ${local}  ${title}${states ? `  (also ${states.slice(0, 5).join(' ')}${states.length > 5 ? ` and ${states.length - 5} more` : ''}: same page)` : ''}`);
  const show = (heading, list) => {
    if (list.length === 0) return;
    lines.push(heading);
    for (const { path, why, from } of list.slice(0, 40)) lines.push(`  ${path}  ${why}  (from ${from})`);
    if (list.length > 40) lines.push(`  and ${list.length - 40} more, in the list`);
  };
  show('Left out', left.filter((entry) => !entry.undecided));
  show('NOT SEEN, decide each one', left.filter((entry) => entry.undecided));
  for (const reason of unsettled) lines.push(`NOT SETTLED: ${reason}`);
  for (const note of notes) lines.push(`Note: ${note}`);
  return lines;
}

const WORDS = { pass: '✅ complete', fail: '❌ incomplete', inconclusive: '⚠️  could not be settled' };

/** Make the list, or check the one on disk. */
export async function routeList(input) {
  const { original, slug, out, update = false, clone, skip = [], include = [] } = input;
  const file = join(out, 'routes.json');
  let old = null;
  if (existsSync(file)) {
    try { old = JSON.parse(readFileSync(file, 'utf8')); } catch { throw new CannotMeasure(`${file} is not valid JSON`); }
    if (!Array.isArray(old.routes) || !old.original) throw new CannotMeasure(`${file} is not a route list`);
    if (original && new URL(original).href !== new URL(old.original).href) throw new CannotMeasure(`${file} is the list of ${old.original}, not of ${original}`);
  }
  if (!old && !original) throw new CannotMeasure(`there is no list at ${file} yet; make it with --original <url>`);
  if (!old && clone) throw new CannotMeasure(`there is no list at ${file} yet; make it before checking the clone`);
  if (old && !update && skip.length + include.length > 0) throw new CannotMeasure('--skip and --include change the list: add --update');

  const browser = await launch();
  try {
    if (clone) {
      const result = await checkClone(browser, old, { ...input, clone });
      // A clone of an unfinished list may lack pages nobody has seen.
      if (result.verdict === 'pass' && old.verdict !== 'pass') return { ...result, verdict: 'inconclusive', list: old, reason: 'the list itself is not settled' };
      return { ...result, list: old };
    }
    const decisions = { skip: [...(old?.skip ?? []).filter((entry) => !skip.some(({ pattern }) => pattern === entry.pattern)), ...skip], include: [...new Set([...(old?.include ?? []), ...include])] };
    // The list's own pages are opened too: nothing may link to them any more.
    const found = await findRoutes(browser, { ...input, original: old?.original ?? original, slug: old?.slug ?? slug, ...decisions, known: old && !update ? old.routes : [] });
    const settled = found.unsettled.length === 0 && !found.left.some((entry) => entry.undecided);
    if (old && !update) {
      const { missing, gone } = compareLists(old.routes, found.routes, found.left);
      return { verdict: missing.length + gone.length > 0 ? 'fail' : settled ? 'pass' : 'inconclusive', missing, gone, found, list: old };
    }
    const { home, routes, left, unsettled, notes } = found;
    const list = {
      original: old?.original ?? original, home, slug: old?.slug ?? slug, madeAt: new Date().toISOString(), browser: `chromium ${browser.version()}`,
      verdict: settled ? 'pass' : 'inconclusive', ...decisions, routes, left, unsettled, notes,
    };
    mkdirSync(out, { recursive: true });
    writeFileSync(file, `${JSON.stringify(list, null, 2)}\n`);
    return { verdict: list.verdict, list, made: true };
  } finally {
    await browser.close();
  }
}

function describe(result, file) {
  const lines = [];
  if (result.made) lines.push(...printList(result.list));
  if (result.found) {
    for (const { path, title, from } of result.missing) lines.push(`MISSING from the list: ${path}  ${title}  (from ${from})`);
    for (const { path, now } of result.gone) lines.push(`On the list, but the site has no such page: ${path}  ${now}`);
    lines.push(...printList(result.found));
    if (result.missing.length + result.gone.length > 0) lines.push('Look at each one, then make the list again with --update.');
  }
  if (result.problems) {
    lines.push(`${result.list.routes.length} pages on the list`);
    for (const { path, kind, detail } of result.problems) lines.push(`  ${kind.toUpperCase()}  ${path}  ${detail}`);
    for (const { path, why } of result.undecided) lines.push(`  NOT SEEN  ${path}  ${why}`);
    if (result.reason) lines.push(result.reason);
  }
  lines.push('', `${WORDS[result.verdict]}  →  ${file}`);
  return lines.join('\n');
}

async function main() {
  const { values } = parseArgs({
    options: {
      original: { type: 'string' }, slug: { type: 'string' }, out: { type: 'string' }, clone: { type: 'string' }, update: { type: 'boolean', default: false },
      skip: { type: 'string', multiple: true, default: [] }, include: { type: 'string', multiple: true, default: [] },
      max: { type: 'string', default: '200' }, settle: { type: 'string', default: '500' },
    },
  });
  if (!values.slug || !/^[a-z0-9][a-z0-9-]*$/.test(values.slug)) throw new CannotMeasure('usage: npm run routes -- --original <url> --slug <slug>');
  for (const name of ['original', 'clone']) if (values[name] && !URL.canParse(values[name])) throw new CannotMeasure(`--${name}: "${values[name]}" is not an address`);
  const skip = values.skip.map((text) => {
    const rule = readSkip(text);
    if (!rule) throw new CannotMeasure(`--skip "${text}": write it as "/path/*: the reason"`);
    return rule;
  });
  for (const path of values.include) if (!path.startsWith('/')) throw new CannotMeasure(`--include "${path}" must start with /`);
  const out = values.out ?? join(REPO_ROOT, 'docs/research', values.slug);
  const onPage = (path, count, waiting) => { if (process.stderr.isTTY) process.stderr.write(`\r\x1b[K${count} opened, ${waiting} waiting  ${path.slice(0, 60)}`); };
  const result = await routeList({ ...values, skip, out, onPage, max: numberOption('max', values.max, 1), settle: numberOption('settle', values.settle, 0) });
  if (process.stderr.isTTY) process.stderr.write('\r\x1b[K');
  console.log(describe(result, join(out, 'routes.json')));
  return EXIT[result.verdict];
}

runAsCommand(import.meta.url, main);
