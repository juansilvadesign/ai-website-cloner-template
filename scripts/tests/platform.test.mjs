/**
 * Real browser, local sites. Pages of each platform and pages that only look like
 * one; then a clone that stands alone, made to use one thing of the original at a
 * time. All of these wrong clones look exactly right.
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { launch } from '../lib/page-visit.mjs';
import { comparePages } from '../pixel-compare.mjs';
import { checkClone, findPlatform } from '../platform.mjs';

const CLI = fileURLToPath(new URL('../platform.mjs', import.meta.url));
const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const doc = (body, { head = '', html = '' } = {}) => `<!doctype html><html lang="en" ${html}><head><meta name="viewport" content="width=device-width"><title>Studio</title>${head}</head><body><h1>Studio</h1>${body}</body></html>`;

/** Three sites, each on its own host: path → HTML, or [status, type, body]. */
const sites = { original: {}, clone: {}, elsewhere: {} };
const base = {};
const servers = [];
let browser;
let root;

before(async () => {
  for (const name of Object.keys(sites)) {
    const server = createServer((request, response) => {
      const { pathname } = new URL(request.url, 'http://x');
      let answer = sites[name][pathname];
      if (!answer) answer = { js: [200, 'text/javascript', ''], css: [200, 'text/css', ''], gif: [200, 'image/gif', PIXEL] }[pathname.split('.').pop()] ?? [404, 'text/plain', 'no'];
      const [status, type, body] = typeof answer === 'string' ? [200, 'text/html; charset=utf-8', answer] : answer;
      response.writeHead(status, { 'content-type': type, 'access-control-allow-origin': '*' });
      response.end(body);
    });
    await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
    servers.push(server);
    base[name] = `http://127.0.0.1:${server.address().port}`;
  }
  root = mkdtempSync(join(tmpdir(), 'platform-'));
  browser = await launch();
});
after(async () => {
  await browser?.close();
  for (const server of servers) server.close();
  rmSync(root, { recursive: true, force: true });
});

const find = (html, files = {}) => {
  sites.original = { '/': html, ...files };
  return findPlatform(browser, { original: `${base.original}/`, settle: 50 });
};
const names = ({ platforms }) => platforms.map(({ name }) => name);
const traps = ({ platforms }) => Object.fromEntries(platforms[0].watch.map(({ trap, count }) => [trap, count]));
const css = (text) => [200, 'text/css', text];

// ---------------------------------------------------------------- which platform

test('each mark is enough by itself', async () => {
  const marks = {
    Webflow: [{ html: 'data-wf-page="1"' }, { html: 'data-wf-site="1"' }, { head: '<meta content="Webflow" name="generator">' }],
    Framer: [{ head: '<meta name="generator" content="Framer 72b52f5">' }, { head: '<script type="framer/appear" id="x">{}</script>' }, { body: '<div id="main" data-framer-hydrate-v2="{}">Hi</div>' }],
    WordPress: [
      { head: '<meta name="generator" content="WordPress 7.2">' }, { head: '<link rel="https://api.w.org/" href="/wp-json/">' },
      { head: '<script src="/wp-includes/js/a.js"></script>' }, { head: '<link rel="stylesheet" href="/wp-content/themes/a/a.css">' }, { head: '<script src="/wp-content/plugins/a/a.js"></script>' },
    ],
  };
  for (const [name, list] of Object.entries(marks)) {
    for (const { body = '', ...rest } of list) {
      const result = await find(doc(body, rest));
      assert.deepEqual([names(result), result.verdict], [[name], 'pass'], JSON.stringify(rest) + body);
    }
  }
});

test('a page that only talks about a platform, or shows a file from one, is not made with it', async () => {
  const result = await find(doc(`<p>Webflow, Framer and WordPress compared</p><div class="w-tabs w-slider elementor-element">Tabs</div>
    <img src="/wp-content/uploads/2026/12/a.gif"><img src="/wp-content/themes/old/logo.gif"><img src="data:," data-src="https://framerusercontent.com/images/a.png"><a href="https://webflow.com">Webflow</a>`, { head: '<meta name="description" content="Webflow or WordPress?"><meta name="generator" content="Astro v7">' }));
  assert.deepEqual([names(result), result.verdict], [[], 'inconclusive']);
});

test('the traps of the page are counted, also those a script takes away on arrival', async () => {
  const wordpress = await find(doc('<div class="elementor-element elementor-invisible">A</div><div class="elementor-element elementor-invisible">B</div><script>document.querySelectorAll(".elementor-invisible").forEach((e) => e.classList.remove("elementor-invisible"))</script>', { head: '<meta name="generator" content="WordPress 7.2">' }));
  assert.deepEqual(traps(wordpress), { Elementor: 2, 'Entrance animations': 2 });
  // Added by a script, and only on a phone.
  const webflow = await find(doc('<script>if (innerWidth < 600) document.body.insertAdjacentHTML("beforeend", "<div class=w-nav data-collapse=small>Menu</div>")</script><div class="w-nav" data-collapse="medium">Menu</div>', { html: 'data-wf-page="1"' }));
  assert.deepEqual(traps(webflow), { Menu: 2 });
  assert.match(webflow.notes.join(), /up to 991px/);
});

// ---------------------------------------------------------------- at which widths

test('the widths are those of rules this page uses, from every place CSS can be', async () => {
  const many = (selector, count) => Array.from({ length: count }, (_, i) => `${selector}{--v${i}:1}`).join('');
  const result = await find(doc('<p class="md:flex">Hi</p>', {
    html: 'data-wf-page="1"',
    head: `<link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/tablet.css" media="(max-width: 860px)"><link rel="stylesheet" href="${base.elsewhere}/far.css">
    <style>@layer a { @supports (display: grid) { @media (max-width: 479px) { ${many('p', 6)} } } }
    .md\\:flex { @media (width >= 48rem) { ${Array.from({ length: 6 }, (_, i) => `--n${i}:1;color:red;&:hover{color:blue}`).join('')} } }</style>`,
  }), {
    '/site.css': css(`@import "/more.css"; @media (max-width: 600px) { ${many('.nobody', 50)} } @media print and (max-width: 555px) { ${many('p', 50)} } @media (max-width: 1200px) { p{color:red} }`),
    '/more.css': css(`@media screen and (max-width: 991px) { ${many('p:hover', 9)} }`),
    '/tablet.css': css(many('p', 6)),
  });
  assert.equal(result.from, 'the stylesheets');
  assert.ok(result.layoutChangesAt.includes(991), 'a file brought in by @import');
  assert.ok(result.layoutChangesAt.includes(860), 'the media attribute of a link');
  assert.ok(result.layoutChangesAt.includes(767), 'a media query inside a rule');
  assert.ok(result.layoutChangesAt.includes(479), 'inside @layer and @supports');
  assert.deepEqual(result.layoutChangesAt, [991, 860, 767, 479], 'and nothing else');
  assert.deepEqual(result.otherWidths, [1200], 'a detail is listed apart; rules for nobody and for paper are not listed');
});

test('a stylesheet from another host is read too', async () => {
  sites.elsewhere = { '/far.css': css('@media (max-width: 700px) { p{color:red} }') };
  const result = await find(doc('<p>Hi</p>', { head: `<link rel="stylesheet" href="${base.elsewhere}/far.css">` }));
  assert.deepEqual(result.layoutChangesAt, [700]);
  sites.elsewhere = {};
});

test('the platform\'s own settings win over the stylesheets', async () => {
  const style = '<style>@media (max-width: 500px) { p{color:red} }</style>';
  const framer = await find(doc('<p>Hi</p><script type="framer/appear" id="__framer__breakpoints">[{"hash":"a","mediaQuery":"(min-width: 1200px)"},{"hash":"b","mediaQuery":"(min-width: 810px) and (max-width: 1199.98px)"},{"hash":"c","mediaQuery":"(max-width: 809.98px)"}]</script>', { head: style }));
  assert.deepEqual([framer.layoutChangesAt, framer.otherWidths, framer.compareAt], [[1199, 809], [500], [1440, 1200, 1199, 810, 809, 390]]);
  const elementor = await find(doc('<p>Hi</p><script>var elementorFrontendConfig = { responsive: { activeBreakpoints: { mobile: { value: 767, direction: "max" }, widescreen: { value: 2400, direction: "min" } } } }</script>', { head: `<meta name="generator" content="WordPress 7">${style}` }));
  assert.deepEqual([elementor.layoutChangesAt, elementor.from], [[2399, 767], 'the settings of the platform']);
});

test('a clone that changes at the wrong width passes at 1440 and 390, and fails at the widths printed here', async () => {
  const layout = (width) => doc('<main><div></div><div></div></main>', { html: 'data-wf-page="1"', head: `<style>body{margin:0}main{display:flex}div{flex:1;height:200px;background:#246}div+div{background:#a42}@media(max-width:${width}px){main{display:block}}</style>` });
  const { compareAt } = await find(layout(991));
  sites.clone = { '/': layout(1023) };
  const compare = (widths) => comparePages({ original: `${base.original}/`, clone: `${base.clone}/`, out: join(root, 'pixels'), widths, settle: 50, drift: 0, confirm: 0 });
  assert.equal((await compare([1440, 390])).verdict, 'pass');
  const report = await compare(compareAt);
  assert.deepEqual(report.widths.filter(({ verdict }) => verdict === 'fail').map(({ width }) => width), [992]);
});

// ---------------------------------------------------------------- does the clone stand alone

const FORMS = '<script>fetch;"https://webflow.com/api/v1/form/"+document.documentElement.dataset.wfSite</script>';
const original = () => doc('<p>Hi</p>', { head: `<script src="${base.elsewhere}/analytics.js"></script>` }) + `<form action="${base.elsewhere}/subscribe"></form>`;
const faithful = (body = '', options = {}) => doc(`<img src="/a.gif"><a href="${base.original}/contact">Contact</a><form action="/demo"><button>Send</button></form><form><input></form>
  <iframe src="${base.elsewhere}/map"></iframe><div style="height:2500px"></div><p id="end">End</p>${body}`, { ...options, head: `<link rel="canonical" href="${base.original}/"><script src="${base.elsewhere}/ours.js"></script><link rel="stylesheet" href="/own.css">${options.head ?? ''}` });
const check = (html, files = {}) => {
  sites.original = { '/': original() };
  sites.elsewhere = { '/map': `<img src="${base.original}/inside-the-map.gif">` };
  sites.clone = { '/': html, ...files };
  return checkClone(browser, { original: `${base.original}/`, clone: `${base.clone}/`, settle: 100 });
};

test('a clone with its own files passes, and may link to the original', async () => {
  const result = await check(faithful('<img src="data:," data-src="/b.gif">', { html: 'data-wf-site="1"' }));
  assert.deepEqual(result, { verdict: 'pass', problems: [], shared: [] });
});

test('a clone that uses one thing of the original is rejected, whatever it is', async () => {
  const site = 'loaded from the original site';
  const file = '/x.gif';
  const at = () => `${base.original}${file}`;
  const webflow = 'https://cdn.prod.website-files.com/1/x.gif';
  const wrong = {
    'a picture': [`<img src="${at()}">`, site, at()],
    'a picture not loaded yet': [`<img src="data:," data-src="${webflow}">`, 'loaded from Webflow', webflow],
    'a picture for other screens': [`<img src="/a.gif" srcset="/a.gif 1x, ${at()} 9x">`, site, at()],
    'a picture for wide screens': [`<picture><source media="(min-width: 5000px)" srcset="${at()}"><img src="/a.gif"></picture>`, site, at()],
    'a poster': [`<video poster="${at()}"></video>`, site, at()],
    'a picture in a style, not shown yet': [`<i hidden style="background: url('${at()}')"></i>`, site, at()],
    'a picture in a component': [`<x-a></x-a><script>document.querySelector('x-a').attachShadow({ mode: 'open' }).innerHTML = '<img src="data:," data-src="${at()}">'</script>`, site, at()],
    'a picture a script loads at the end of the page': [`<script>new IntersectionObserver(([e]) => { if (e.isIntersecting) new Image().src = '${at()}'; }).observe(document.getElementById('end'))</script>`, site, at()],
    'a picture a script loads on a phone': [`<script>if (innerWidth < 600) new Image().src = '${at()}'</script>`, site, at()],
    'their analytics': [`<script src="${base.elsewhere}/analytics.js"></script>`, 'the same outside file as the original', `${base.elsewhere}/analytics.js`],
    'a form': [`<form action="${base.original}/send"></form>`, 'a form that sends to the original', `${base.original}/send`],
    'a button that sends elsewhere': [`<form><button formaction="${base.original}/send">Go</button></form>`, 'a form that sends to the original', `${base.original}/send`],
    'their newsletter': [`<form action="${base.elsewhere}/subscribe"></form>`, 'a form that sends to the original', `${base.elsewhere}/subscribe`],
  };
  for (const [what, [body, kind, url]] of Object.entries(wrong)) {
    const result = await check(faithful(body));
    assert.deepEqual([result.verdict, result.problems], ['fail', [{ kind, url }]], what);
  }
  const lazy = ['one', 'two', 'three'].map((name) => `${base.original}/${name}.gif`);
  const waiting = await check(faithful(`<img src="data:," data-lazy-src="${lazy[0]}" data-lazy-srcset="${lazy[1]} 2x"><i data-bg="${lazy[2]}"></i>`));
  assert.deepEqual(waiting.problems.map(({ url }) => url).sort(), [...lazy].sort(), 'pictures waiting in the attributes of lazy loaders');
  const icon = await check(faithful('', { head: `<link rel="icon" href="${at()}">` }));
  assert.deepEqual(icon.problems, [{ kind: site, url: at() }], 'an icon');
  const font = await check(faithful(), { '/own.css': css(`@font-face{font-family:Unused;src:url(${base.original}/f.woff2)}`) });
  assert.deepEqual(font.problems, [{ kind: site, url: `${base.original}/f.woff2` }], 'a font only named in the stylesheet');
});

test('Webflow\'s script with the original\'s site number sends every form to its owner', async () => {
  const form = '<div class="w-form"><form><input></form></div>';
  const problems = async (body, html) => (await check(faithful(body, { html }))).problems;
  assert.deepEqual(await problems(form + FORMS, 'data-wf-site="1"'), [{ kind: 'a form that sends to the original', url: 'https://webflow.com/api/v1/form/' }]);
  assert.deepEqual(await problems(form + FORMS, ''), [], 'without the number it goes nowhere');
  assert.deepEqual(await problems(form, 'data-wf-site="1"'), [], 'nor without the script');
  const file = await check(faithful(`${form}<script src="/webflow.js"></script>`, { html: 'data-wf-site="1"' }), { '/webflow.js': [200, 'text/javascript', FORMS.replace(/<\/?script>/g, '')] });
  assert.equal(file.verdict, 'fail', 'the script in a file of its own');
});

// ---------------------------------------------------------------- could not be read

test('a page that refuses, is blank or checks the visitor is never an answer', async () => {
  const refused = [[[403, 'text/html', doc('No')], /HTTP 403/], ['<!doctype html><title>Studio</title>', /shows nothing/], [doc('Wait').replace('Studio</title>', 'Just a moment...</title>'), /bot check/]];
  for (const [answer, message] of refused) {
    await assert.rejects(find(answer), message);
    // As the original and as the clone.
    sites.clone = { '/': faithful() };
    await assert.rejects(checkClone(browser, { original: `${base.original}/`, clone: `${base.clone}/`, settle: 0 }), message);
    sites.original = { '/': original() };
    sites.clone = { '/': answer };
    await assert.rejects(checkClone(browser, { original: `${base.original}/`, clone: `${base.clone}/`, settle: 0 }), message);
  }
  await assert.rejects(checkClone(browser, { original: `${base.clone}/a`, clone: `${base.clone}/b` }), /own host/);
});

test('the command answers with 0, 1 and 2, and writes the report', async () => {
  const run = (...args) => new Promise((done) => execFile(process.execPath, [CLI, '--settle', '50', ...args], (error, stdout, stderr) => done([error?.code ?? 0, stdout + stderr])));
  sites.original = { '/': doc('<div class="w-tabs">Tabs</div>', { html: 'data-wf-page="1"' }), '/plain': doc('Hi') };
  sites.clone = { '/': doc('Hi'), '/bad': doc(`<img src="${base.original}/x.gif">`) };
  const [code, text] = await run('--original', `${base.original}/`, '--out', root);
  assert.equal(code, 0, text);
  assert.match(text, /Webflow {2}→ {2}\.claude\/skills\/clone-website\/references\/webflow\.md[^]*Tabs \(1\)/);
  assert.deepEqual(names(JSON.parse(readFileSync(join(root, 'platform.json'), 'utf8'))), ['Webflow']);
  assert.equal((await run('--original', `${base.original}/plain`))[0], 2, 'no recipe');
  assert.equal((await run('--original', `${base.original}/`, '--clone', `${base.clone}/`))[0], 0);
  const [bad, why] = await run('--original', `${base.original}/`, '--clone', `${base.clone}/bad`);
  assert.equal(bad, 1);
  assert.match(why, /loaded from the original site \(1\):\n.*x\.gif/);
  for (const args of [[], ['--original', 'studio'], ['--original', `${base.original}/`, '--slug', '../x'], ['--original', `${base.original}/`, '--wrong'], ['--original', 'http://127.0.0.1:1/']]) assert.equal((await run(...args))[0], 2, args.join(' '));
});
