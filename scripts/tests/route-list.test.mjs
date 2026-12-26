/**
 * Real browser, local site. Each page below can be reached in one way only, so a
 * page that is missing from the list says which way the tool stopped seeing.
 * Then the list, and the clone, are broken on purpose.
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { compareLists } from '../lib/routes.mjs';
import { routeList } from '../route-list.mjs';

const CLI = fileURLToPath(new URL('../route-list.mjs', import.meta.url));
const page = (title, body = '', head = '') => `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>${title}</title>${head}<body><h1>${title}</h1>${body}`;
const link = (href) => `<a href="${href}">Go to ${href.replace(/\W+/g, ' ')}</a> `;
const script = (code) => `<script>${code}</script>`;

const HOME = page('Studio', `
  <header><button aria-expanded="false" id="menu">Menu</button><nav id="nav"></nav>
  <a href="/services" aria-haspopup="true" id="services">Services</a><div id="drop"></div></header>
  ${link('/about/')} ${link('about?utm_source=home')} ${link('#contact')} ${link('/menu.pdf')} ${link('mailto:a@b.c')} ${link('https://elsewhere.example/x')} ${link('http://[broken')}
  ${link('/old')} ${link('/gone')} ${link('/account')} ${link('/product?id=1')} ${link('/product?id=2')} ${link('/news')} ${link('/news?tab=2')} ${link('/download')}
  <button onclick="location.href='/from-onclick'">Prices</button> <x-card></x-card> <svg><a href="/from-svg"><text y="20">Drawn</text></a></svg>
  <details><summary>Questions</summary><div id="answer"></div></details>
  <button id="more">Load more</button><div id="posts"></div>
  <button id="plain">Our story</button><div id="card" style="cursor:pointer">A project</div><a id="empty" href="#">A film</a>
  ${'<button class="buy">Buy</button>'.repeat(9)}
  <form action="/subscribe"><button>Show more</button></form>
  <div style="height:3000px"></div><div id="end"></div>`) + script(`
  const add = (id, ...paths) => paths.forEach((path) => { document.getElementById(id).insertAdjacentHTML('beforeend', '<a href="' + path + '">' + path + '</a> '); });
  const later = (id, event, path) => document.getElementById(id).addEventListener(event, () => add(...path), { once: true });
  later('menu', 'click', ['nav', '/from-menu']); later('services', 'mouseenter', ['drop', '/from-hover']);
  document.querySelector('summary').addEventListener('click', () => add('answer', '/from-summary'), { once: true });
  plain.onclick = () => { history.pushState(null, '', '/from-button'); }; card.onclick = () => { location.href = '/from-card'; }; empty.onclick = () => { open('/from-tab'); return false; };
  document.querySelectorAll('.buy').forEach((buy) => { buy.onclick = () => { fetch('/order', { method: 'POST' }); navigator.sendBeacon('/order'); }; });
  let posts = 0; document.getElementById('more').onclick = (event) => { add('posts', '/post-' + ++posts); if (posts === 3) event.target.remove(); };
  document.querySelector('x-card').attachShadow({ mode: 'open' }).innerHTML = '<a href="/from-shadow">Card</a>';
  if (innerWidth < 600) add('nav', '/from-phone');
  new IntersectionObserver(([entry], watch) => { if (entry.isIntersecting) { watch.disconnect(); add('end', '/from-scroll'); } }).observe(document.getElementById('end'));`);

const plain = (...names) => Object.fromEntries(names.map((name) => [`/${name}`, page(name)]));
/** path → HTML, or [status, headers, body]. */
const SITE = {
  '/': HOME,
  '/about': page('About', link('/from-about') + link('/')),
  ...plain('services', 'from-menu', 'from-hover', 'from-summary', 'from-shadow', 'from-svg', 'from-phone', 'from-scroll', 'from-onclick', 'from-about', 'from-sitemap', 'from-page-two', 'from-button', 'from-card', 'from-tab', 'post-1', 'post-2', 'post-3', 'new', 'by-hand'),
  '/old': [301, { location: '/new' }],
  '/account': [302, { location: '/login?next=account' }],
  '/login': page('Sign in', '<form><input type="password"></form>'),
  '/product?id=1': page('Mat'),
  '/product?id=2': page('Ball'),
  '/news': page('News'),
  '/news?tab=2': page('News', link('/from-page-two')),
  '/download': [200, { 'content-type': 'application/pdf', 'content-disposition': 'attachment' }, '%PDF-1.4'],
  '/robots.txt': [200, { 'content-type': 'text/plain' }, 'User-agent: *\nDisallow: /cart\nSitemap: /maps.xml\n'],
  '/maps.xml': () => [200, { 'content-type': 'application/xml' }, `<sitemapindex><sitemap><loc>${base}/pages.xml.gz</loc></sitemap></sitemapindex>`],
  '/pages.xml.gz': () => [200, { 'content-type': 'application/gzip' }, gzipSync(`<urlset><url><loc>${base}/from-sitemap</loc></url><url><loc>${base}/about/</loc></url></urlset>`)],
};
const PAGES = ['/', '/about', '/from-about', '/from-button', '/from-card', '/from-hover', '/from-menu', '/from-onclick', '/from-page-two', '/from-phone', '/from-scroll', '/from-shadow', '/from-sitemap', '/from-summary', '/from-svg', '/from-tab',
  '/login', '/new', '/news', '/post-1', '/post-2', '/post-3', '/product?id=1', '/product?id=2', '/services'];

let site = SITE;
let server;
let base;
let root;
let opened = [];

before(async () => {
  server = createServer((request, response) => {
    opened.push(request.url);
    const url = new URL(request.url, 'http://localhost');
    const path = url.pathname.replace(/(.)\/$/, '$1');
    let answer = site[path + url.search] ?? (url.pathname === '/login' ? site['/login'] : undefined) ?? site['*'] ?? [404, {}, page('Not found')];
    if (typeof answer === 'function') answer = answer();
    const [status, headers = {}, body = ''] = typeof answer === 'string' ? [200, {}, answer] : answer;
    response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', ...headers });
    response.end(body);
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  base = `http://127.0.0.1:${server.address().port}`;
  root = mkdtempSync(join(tmpdir(), 'route-list-'));
});
after(() => {
  server.close();
  rmSync(root, { recursive: true, force: true });
});

let folders = 0;
const folder = () => join(root, String(folders++));
const make = (pages, options = {}) => {
  site = pages;
  opened = [];
  return routeList({ original: `${base}/`, slug: 'studio', out: folder(), settle: 50, ...options });
};
const paths = (list) => list.map(({ path }) => path);
const write = async (list) => {
  const out = folder();
  mkdirSync(out);
  writeFileSync(join(out, 'routes.json'), JSON.stringify(list));
  return out;
};
let full;

test('every page is found, each through the only way that leads to it', async () => {
  const result = await make(SITE);
  full = result.list;
  assert.deepEqual(paths(full.routes), PAGES);
  assert.equal(result.verdict, 'pass', JSON.stringify([full.left, full.unsettled], null, 1));
  assert.deepEqual(full.left.map(({ path, state }) => [path, state]), [['/account', 'login'], ['/download', 'file'], ['/gone', 'missing'], ['/old', 'redirect']]);
  assert.deepEqual(full.routes.find(({ path }) => path === '/news').states, ['?tab=2'], 'the same page in another state is noted, not listed as a page');
  assert.equal(full.routes.find(({ path }) => path === '/product?id=1').local, '/studio/product/id-1/');
  assert.ok(!opened.some((url) => /subscribe|order/.test(url)), 'nothing may be sent: neither a form nor what a button wants to send');
});

test('a list that lacks a page is rejected, whichever page it is', async () => {
  // One real run from the disk, then every other page against what that run found.
  const out = await write({ ...full, routes: full.routes.filter(({ path }) => path !== '/from-menu') });
  const result = await routeList({ slug: 'studio', out, settle: 50 });
  assert.equal(result.verdict, 'fail');
  assert.deepEqual([paths(result.missing), paths(result.gone)], [['/from-menu'], []]);
  for (const path of PAGES) {
    const { missing, gone } = compareLists(full.routes.filter((route) => route.path !== path), result.found.routes, result.found.left);
    assert.deepEqual([paths(missing), paths(gone)], [[path], []], path);
  }
});

test('the full list passes again, and one with an invented page does not', async () => {
  const same = await routeList({ slug: 'studio', out: await write(full), settle: 50 });
  assert.equal(same.verdict, 'pass', JSON.stringify([same.missing, same.gone, same.found.left]));
  const more = await routeList({ slug: 'studio', out: await write({ ...full, routes: [...full.routes, { path: '/team', local: '/studio/team/' }, { path: '/old', local: '/studio/old/' }] }), settle: 50 });
  assert.equal(more.verdict, 'fail');
  assert.deepEqual(more.gone.map(({ path, now }) => [path, now]), [['/team', 'answers HTTP 404'], ['/old', 'leads to /new']]);
});

test('what could not be seen is never a complete list, until someone decides', async () => {
  const pages = { ...SITE, '/': page('Studio', link('/cart') + link('/secret') + link('/about') + link('/check')), '/cart': page('Cart'), '/secret': [403, {}, page('No')], '/check': page('Just a moment...') };
  const first = await make(pages);
  assert.equal(first.verdict, 'inconclusive');
  assert.deepEqual(first.list.left.map(({ path, state, undecided }) => [path, state, undecided]), [['/cart', 'robots', true], ['/check', 'refused', true], ['/secret', 'refused', true]]);
  assert.ok(!opened.includes('/cart'), 'robots.txt was not respected');
  assert.equal(opened.filter((url) => url === '/secret').length, 1, 'a refusal must not be tried again');

  const out = await write(first.list);
  await assert.rejects(routeList({ slug: 'studio', out, skip: [{ pattern: '/check', why: 'x' }] }), /--update/);
  const decided = await routeList({ slug: 'studio', out, update: true, settle: 50, include: ['/cart', '/by-hand'], skip: [{ pattern: '/secret', why: 'refused' }, { pattern: '/check', why: 'a bot check' }] });
  assert.equal(decided.verdict, 'pass');
  assert.deepEqual(paths(decided.list.routes), ['/', '/about', '/by-hand', '/cart', '/from-about', '/from-sitemap']);
  // The decisions stay with the list.
  opened = [];
  assert.equal((await routeList({ slug: 'studio', out, settle: 50 })).verdict, 'pass');
  assert.ok(!opened.includes('/secret'));
});

test('a site without end stops at --max and is not called complete', async () => {
  const pages = { '*': page('Home', link('/1')) };
  for (let i = 1; i < 30; i++) pages[`/${i}`] = page(`Day ${i}`, link(`/${i + 1}`));
  const result = await make(pages, { max: 5 });
  assert.equal(result.verdict, 'inconclusive');
  assert.deepEqual(result.list.left.map(({ path, state }) => [path, state]), [['/5', 'unopened']]);
});

test('a page that never stops loading more is not called complete', async () => {
  const result = await make({ '/': page('Feed', '<button id="b">Load more</button>') + script(`let n = 0; b.onclick = () => document.body.insertAdjacentHTML('beforeend', '<a href="#p' + ++n + '">x</a>');`) });
  assert.equal(result.verdict, 'inconclusive');
  assert.match(result.list.unsettled.join(), /loaded more/);
});

test('a site that answers 200 to anything: a dead link is not a page', async () => {
  const result = await make({ '*': page('Studio', link('/about') + link('/ghost')), '/about': page('About'), '/robots.txt': [404], '/sitemap.xml': page('Studio') });
  assert.equal(result.verdict, 'pass');
  assert.deepEqual(paths(result.list.routes), ['/', '/about']);
  assert.deepEqual(result.list.left.map(({ path, state }) => [path, state]), [['/ghost', 'missing']]);
});

test('pages behind # are pages', async () => {
  const app = page('App', '<main></main>') + script(`const show = () => { const at = location.hash.slice(2); document.title = at || 'App'; document.querySelector('main').innerHTML = '<a href="#/">Home</a><a href="#/work">Work</a><a href="#top">Top</a>' + (at === 'work' ? '<a href="#/work/one">One</a>' : ''); }; show(); addEventListener('hashchange', show);`);
  const result = await make({ '/': app });
  assert.deepEqual(result.list.routes.map(({ path, local }) => [path, local]), [['/', '/studio/'], ['/#/work', '/studio/work/'], ['/#/work/one', '/studio/work/one/']]);
});

test('a site behind a login or a block is not listed at all', async () => {
  for (const [pages, reason] of [
    [{ '/': [401, {}, HOME] }, /login/],
    [{ '/': [403, {}, HOME] }, /403/],
    [{ '/': page('Just a moment...') }, /bot check/],
    [{ '/': [302, { location: '/login' }], '/login': SITE['/login'] }, /asks for a login/],
  ]) await assert.rejects(make(pages), reason);
});

// ---------------------------------------------------------------- the clone

const LIST = { original: 'https://studio.example/', slug: 'studio', verdict: 'pass', routes: [
  { path: '/', local: '/studio/', title: 'Studio', heading: 'Studio' },
  { path: '/about', local: '/studio/about/', title: 'About', heading: 'About' },
  { path: '/blog/one', local: '/studio/blog/one/', title: 'One', heading: 'One' },
] };
const CLONE = {
  '/': page('All clones'),
  '/studio': page('Studio', link('/studio/about/') + link('blog/one') + link('https://studio.example/shop') + link('/studio/menu.pdf') + link('https://elsewhere.example/')),
  '/studio/about': page('About', link('/studio/')),
  '/studio/blog/one': page('One'),
};
const check = async (pages, list = LIST) => {
  site = { ...CLONE, ...pages };
  return routeList({ slug: 'studio', out: await write(list), clone: `${base}/studio/`, settle: 50 });
};

test('a clone with every page passes, but not for a list that is not settled', async () => {
  const right = await check({});
  assert.equal(right.verdict, 'pass', JSON.stringify(right.problems));
  assert.equal((await check({}, { ...LIST, verdict: 'inconclusive' })).verdict, 'inconclusive');
  // A title or a heading rewritten on purpose is still that page.
  assert.equal((await check({ '/studio/about': page('About').replace('<title>About', '<title>About us') })).verdict, 'pass');
});

const HUB_FALLBACK = { '*': page('All clones') };
for (const [name, wrong, expected] of [
  ['a page is missing', { '/studio/about': [404, {}, page('Not found')] }, [['/', 'broken link'], ['/about', 'missing']]],
  ['a missing page answers 200', { '/studio/blog/one': undefined, ...HUB_FALLBACK }, [['/blog/one', 'missing']]],
  ['a page leads to another', { '/studio/about': [302, { location: '/studio/' }] }, [['/about', 'missing']]],
  ['an address shows the wrong page', { '/studio/about': CLONE['/studio/blog/one'] }, [['/about', 'another page']]],
  ['a link still goes to the original', { '/studio/about': page('About', link('https://www.studio.example/blog/one/')) }, [['/about', 'link to the original']]],
  ['a link lost its prefix', { '/studio/about': page('About', link('/about')) }, [['/about', 'link out of the clone']]],
  ['a link leads nowhere', { '/studio/about': page('About', link('/studio/team')) }, [['/about', 'broken link']]],
]) {
  test(`the clone is rejected when ${name}`, async () => {
    const result = await check(wrong);
    assert.equal(result.verdict, 'fail');
    assert.deepEqual(result.problems.map(({ path, kind }) => [path, kind]), expected);
  });
}

const run = (...args) => new Promise((done) => execFile(process.execPath, [CLI, ...args], (error, stdout, stderr) => done({ code: error?.code ?? 0, text: stdout + stderr })));

test('the command: 0 complete, 1 incomplete, 2 not settled', async () => {
  site = { '/': page('Studio', link('/about')), '/about': page('About') };
  const args = ['--slug', 'studio', '--out', folder(), '--settle', '50'];
  assert.equal((await run(...args)).code, 2, 'no list yet');
  const made = await run('--original', `${base}/`, ...args);
  assert.equal(made.code, 0, made.text);
  assert.match(made.text, /2 pages to clone/);
  const file = join(args[3], 'routes.json');
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).routes.length, 2);

  site['/'] = page('Studio', link('/about') + link('/team'));
  site['/team'] = page('Team');
  const before = readFileSync(file, 'utf8');
  const lacks = await run(...args);
  assert.equal(lacks.code, 1, lacks.text);
  assert.match(lacks.text, /MISSING from the list: \/team/);
  assert.equal(readFileSync(file, 'utf8'), before, 'a check must not change the list');
  assert.equal((await run(...args, '--update')).code, 0);
  assert.equal((await run(...args)).code, 0);

  assert.equal((await run(...args, '--clone', `${base}/nothing-here/`)).code, 1);
  for (const bad of [['--skip', '/team', '--update'], ['--original', 'https://other.example/'], ['--clone', 'http://127.0.0.1:1/'], ['--nonsense']]) {
    const answer = await run(...args, ...bad);
    assert.equal(answer.code, 2, `${bad.join(' ')}: ${answer.text}`);
  }
  assert.equal((await run('--slug', '../x')).code, 2);
});
