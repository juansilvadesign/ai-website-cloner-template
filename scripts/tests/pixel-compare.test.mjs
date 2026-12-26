/**
 * Real browser, local pages. The original moves by itself on every visit, so
 * each wrong clone below has to be caught THROUGH the noise margin, and the
 * faithful clone has to survive it.
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { comparePages } from '../pixel-compare.mjs';

const CLI = fileURLToPath(new URL('../pixel-compare.mjs', import.meta.url));

/** The page under test. `wrong` overrides one thing at a time. */
function site(visit, wrong = {}) {
  const w = {
    button: '#1f4fd8', heading: 'Pilates for people in a hurry', gap: 24, cards: 3, weight: 400,
    phoneCss: '', extra: '', lazy: true, ticker: '#e8eef9', ...wrong,
  };
  // Changes on every visit: a bar of another length and shade.
  const bar = `width:${90 + (visit % 4) * 60}px;background:hsl(210 60% ${70 + (visit % 3) * 4}%)`;
  const cards = Array.from({ length: w.cards }, (_, i) => `<article><h2>Plan ${i + 1}</h2><p>Two classes a week, any time you like.</p></article>`).join('');
  return `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>t</title><style>
    *{box-sizing:border-box;margin:0} body{font:400 16px/1.5 sans-serif;color:#222;background:#fff}
    header,main,footer{padding:${w.gap}px} header{background:#f4f1ea} h1{font-size:40px}
    .button{display:inline-block;margin-top:16px;padding:12px 24px;background:${w.button};color:#fff}
    .ticker{height:40px;margin-top:16px;background:${w.ticker}} .ticker i{display:block;height:100%;${bar}}
    .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:24px} article{border:1px solid #ccc;padding:16px;font-weight:${w.weight}}
    .spacer{height:1200px} .late{height:80px;background:#fff} .late.seen{background:#0a7d5a}
    @media(max-width:600px){.cards{grid-template-columns:1fr} h1{font-size:28px} ${w.phoneCss}}
  </style><header><h1>${w.heading}</h1><a class="button">Book a class</a><div class="ticker"><i></i></div></header>
  <main><div class="cards">${cards}</div><div class="spacer"></div><div class="late"></div>${w.extra}</main><footer>Rua Um, 10</footer>
  <script>${w.lazy ? `new IntersectionObserver((e)=>e.forEach((x)=>x.isIntersecting&&x.target.classList.add('seen'))).observe(document.querySelector('.late'))` : ''}</script></html>`;
}

const slide = (n) => `<!doctype html><style>*{margin:0}</style><h1>Clients</h1><div style="margin-left:${n * 200}px;width:150px;height:150px;background:#a33"></div>`;

/**
 * Floats on a sine of the time since loading, and freezes off screen, as real
 * pages do to save battery. `ahead` = a page that loads faster.
 */
const floating = (ahead) => `<!doctype html><style>*{margin:0}i{position:absolute;left:300px;top:2000px;width:80px;height:40px;background:#a33}</style><h1>Clients</h1><div style="height:3500px"></div><i></i>
  <script>const i=document.querySelector('i');let seen=false;new IntersectionObserver((e)=>{seen=e.at(-1).isIntersecting}).observe(i);
  const f=(t)=>{if(seen)i.style.transform='translateY('+50*Math.sin((t+${ahead})/1200)+'px)';requestAnimationFrame(f)};requestAnimationFrame(f)</script>`;

/** 20,000px tall, every 100px a different shade: a tall capture that repeats or drops rows cannot pass. */
function tower(wrong) {
  const rows = Array.from({ length: 200 }, (_, i) => `<div style="height:100px;background:hsl(${(i * 47) % 360} 50% 60%)">${wrong && i === 185 ? 'row one hundred' : `row ${i}`}</div>`);
  return `<!doctype html><meta name="viewport" content="width=device-width"><style>*{margin:0}</style>${rows.join('')}`;
}

// Each error, and where on the 1440px page it must show up: [x0, y0, x1, y1].
// The moving bar sits at y 164-204, x 24-294; no expected area overlaps it, so
// a run that fails because of the bar cannot pass for a run that saw the error.
const WRONG = {
  'a button in a slightly different blue': [{ button: '#2f5fe0' }, [24, 100, 180, 148]],
  'one word changed': [{ heading: 'Pilates for people in no hurry' }, [400, 24, 700, 84]],
  'spacing off by 2px': [{ gap: 26 }, [24, 24, 600, 84]],
  'a missing card': [{ cards: 2 }, [960, 250, 1416, 350]],
  'the wrong font weight': [{ weight: 700 }, [24, 250, 1416, 350]],
  'an extra block at the end': [{ extra: '<p>Added by the clone</p>' }, [24, 1640, 200, 1746]],
  'a reveal that never runs': [{ lazy: false }, [24, 1570, 1416, 1640]],
  'a wrong colour right beside the moving bar': [{ ticker: '#203050' }, [500, 164, 1416, 204]],
};

const pages = {
  '/original': (visit) => site(visit),
  '/faithful': (visit) => site(visit),
  '/phone-only': (visit) => site(visit, { phoneCss: 'h1{text-align:center}' }),
  '/wide': (visit) => site(visit, { extra: '<div style="position:absolute;top:0;left:0;height:1px;width:1700px"></div>' }),
  '/slides': (visit) => slide(((visit - 1) % 3) + 1),
  '/slide-3': () => slide(3),
  '/float': () => floating(0),
  '/float-ahead': () => floating(3770),
  '/tower': () => tower(false),
  '/tower-wrong': () => tower(true),
  '/chaos': (visit) => `<!doctype html><body style="margin:0;height:900px;background:${visit % 2 ? '#fff' : '#000'}"><p style="color:red">x</p>`,
  '/blank': () => '<!doctype html><body>',
  '/blank-too': () => '<!doctype html><body>',
  '/inner': () => '<!doctype html><style>*{margin:0}</style><div style="height:100vh;overflow:auto"><div style="height:4000px;background:linear-gradient(red,blue)"></div></div>',
  '/banner': (visit) => site(visit, { extra: '<aside id="cookies" style="position:fixed;bottom:0;left:0;right:0;height:90px;background:#333"></aside>' }),
};
Object.values(WRONG).forEach(([wrong], i) => { pages[`/wrong-${i}`] = (visit) => site(visit, wrong); });

let server;
let base;
let out;
const visits = {};

before(async () => {
  server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const status = { '/login': 401, '/blocked': 403 }[pathname] ?? (pages[pathname] ? 200 : 404);
    visits[pathname] = (visits[pathname] ?? 0) + 1;
    response.writeHead(status, { 'content-type': 'text/html; charset=utf-8' });
    // Refusals carry a full page on purpose: only the status says it is not the real one.
    response.end((pages[pathname] ?? ((visit) => site(visit)))(visits[pathname]));
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  base = `http://127.0.0.1:${server.address().port}`;
  out = mkdtempSync(join(tmpdir(), 'pixel-compare-'));
});
after(() => {
  server.close();
  rmSync(out, { recursive: true, force: true });
});

const compare = (clone, options = {}) => comparePages({
  original: `${base}/original`, clone: `${base}${clone}`, out, settle: 50, drift: 0, widths: [1440], ...options,
});
const touches = (box, [x0, y0, x1, y1]) => box.x < x1 && box.x + box.width > x0 && box.y < y1 && box.y + box.height > y0;

test('a faithful clone passes at both widths while the original moves', async () => {
  const report = await compare('/faithful', { widths: [1440, 390] });
  assert.equal(report.verdict, 'pass', JSON.stringify(report.widths, null, 1));
  for (const entry of report.widths) assert.ok(entry.noiseShare > 0, 'the original must really move, or this test proves nothing');
  for (const name of ['original', 'clone', 'comparison', 'diff']) assert.ok(existsSync(join(out, `${name}-390.png`)), name);
});

test('two photographs miss a state; confirming a failure finds it', async () => {
  // The clone shows a slide that the first two photographs of the original did not.
  const slides = { original: `${base}/slides` };
  const alone = await compare('/slide-3', { ...slides, confirm: 0 });
  assert.equal(alone.verdict, 'fail');
  visits['/slides'] = 0;
  const confirmed = await compare('/slide-3', slides);
  assert.equal(confirmed.verdict, 'pass');
  assert.equal(confirmed.widths[0].heights.original.length, 3);
});

test('motion that follows the clock is only seen when the photographs are spread in time', async () => {
  const float = { original: `${base}/float` };
  assert.equal((await compare('/float-ahead', float)).verdict, 'fail');
  assert.equal((await compare('/float-ahead', { ...float, drift: 6000 })).verdict, 'pass');
});

for (const [i, [name, [, area]]] of Object.entries(WRONG).entries()) {
  test(`rejects ${name}`, async () => {
    const report = await compare(`/wrong-${i}`);
    assert.equal(report.verdict, 'fail');
    assert.ok(report.widths[0].noiseShare > 0);
    const boxes = report.widths[0].failingBoxes;
    assert.ok(boxes.some((box) => touches(box, area)), `failed somewhere else: ${JSON.stringify(boxes)}`);
  });
}

test('rejects a clone that is only wrong on the phone, and says which width', async () => {
  const report = await compare('/phone-only', { widths: [1440, 390] });
  assert.deepEqual(report.widths.map((entry) => entry.verdict), ['pass', 'fail']);
  assert.ok(report.widths[1].failingBoxes.every((box) => touches(box, [24, 24, 366, 108])), 'it must be the heading that fails');
  assert.equal(report.verdict, 'fail');
});

test('rejects a clone wider than the screen', async () => {
  const report = await compare('/wide');
  assert.equal(report.verdict, 'fail');
  assert.ok(report.widths[0].horizontalOverflow.clone > 200);
});

test('sees an error 18,500px down a very tall page', async () => {
  const tall = { original: `${base}/tower` };
  assert.equal((await compare('/tower?copy', tall)).verdict, 'pass');
  const report = await compare('/tower-wrong', tall);
  assert.equal(report.verdict, 'fail');
  assert.ok(report.widths[0].failingBoxes.every((box) => touches(box, [0, 18_500, 1440, 18_600])), JSON.stringify(report.widths[0].failingBoxes));
});

test('--hide removes a banner; a selector that matches nothing is refused', async () => {
  const banner = { original: `${base}/banner` };
  assert.equal((await compare('/faithful', banner)).verdict, 'fail');
  assert.equal((await compare('/faithful', { ...banner, hide: ['#cookies'] })).verdict, 'pass');
  assert.equal((await compare('/faithful', { ...banner, hide: ['#cookeis'] })).verdict, 'inconclusive');
});

for (const [name, original, clone, reason] of [
  ['an original behind a login', '/login', '/faithful', /401/],
  ['an original that blocks us', '/blocked', '/faithful', /403/],
  ['a clone that is not there', '/original', '/missing', /404/],
  ['two blank pages', '/blank', '/blank-too', /flat colour/],
  ['a page that scrolls inside a container', '/inner', '/inner?copy', /inner container/],
  ['the same address twice', '/original', '/original', /same address/],
  ['an original that never looks the same', '/chaos', '/chaos?copy', null],
]) {
  test(`does not call it a match: ${name}`, async () => {
    const report = await compare(clone, { original: base + original });
    assert.equal(report.verdict, 'inconclusive');
    if (reason) assert.match(report.reason ?? report.widths[0].reason, reason);
    // The report on disk must be this run's, not the last good one's.
    assert.equal(JSON.parse(readFileSync(join(out, 'pixel-report.json'), 'utf8')).verdict, 'inconclusive');
  });
}

test('the command exits 0, 1 and 2', async () => {
  const run = (...args) => new Promise((done) => {
    execFile(process.execPath, [CLI, '--out', out, '--settle', '50', '--drift', '0', '--widths', '1440', ...args], (error, stdout, stderr) => done({ code: error?.code ?? 0, text: stdout + stderr }));
  });
  const original = ['--original', `${base}/original`, '--clone'];
  const good = await run(...original, `${base}/faithful`);
  assert.equal(good.code, 0, good.text);
  const bad = await run(...original, `${base}/wrong-0`);
  assert.equal(bad.code, 1, bad.text);
  assert.match(bad.text, /differs beyond the noise/);
  assert.equal((await run(...original, `${base}/missing`)).code, 2);
  assert.equal((await run()).code, 2);
  assert.equal((await run(...original, `${base}/faithful`, '--shots', '1')).code, 2);
  assert.equal((await run(...original, `${base}/faithful`, '--no-such-flag')).code, 2);
});
