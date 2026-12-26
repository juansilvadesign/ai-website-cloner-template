/**
 * Real browser, local pages. The original changes some of its own text on every
 * visit, and the faithful clone is built with different HTML. So each wrong
 * clone below is caught through both, and by the exact words that are wrong.
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { compareText } from '../text-compare.mjs';

const CLI = fileURLToPath(new URL('../text-compare.mjs', import.meta.url));
const QUOTES = ['“Great studio”, Ana', '“Lovely people”, Bia'];

const CSS = `*{box-sizing:border-box;margin:0} body{font:16px/1.5 sans-serif} header{position:fixed;top:0;left:0;right:0;height:48px;background:#fff}
  main{padding:60px 24px} .up{text-transform:uppercase} .new::after{content:" (new)"} .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
  .track{display:flex;width:300px;overflow:hidden} .track p{flex:0 0 300px} .fold{height:0;overflow:hidden} .late{opacity:0;margin-top:1500px} .late.seen{opacity:1}
  .phone{display:none} @media(max-width:600px){.phone{display:block}.desk{display:none}}`;
const REVEAL = `<script>new IntersectionObserver((e)=>e.forEach((x)=>x.isIntersecting&&x.target.classList.add('seen'))).observe(document.querySelector('.late'))</script>`;

const RIGHT = {
  title: 'Pilates for people in a hurry', button: 'Book a class', plans: ['Plan 1', 'Plan 2'], price: 'R$ 97', answer: 'No. We lend you one.',
  footer: 'Rua Um, 10', placeholder: 'Your email', option: 'Evening', slide: 'Second slide', phone: 'Call us now', late: 'See you soon', extra: '', badge: 'new', quote: null, reveal: REVEAL,
};

/** The original: a split-letter title, text in CSS, a closed answer, a carousel, a component with its own DOM. */
function original(visit, wrong = {}) {
  const w = { ...RIGHT, ...wrong };
  const letters = w.title.split(' ').map((word) => `<span style="display:inline-block">${[...word].map((c) => `<span style="display:inline-block">${c}</span>`).join('')}</span>`).join(' ');
  return `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Studio</title><style>${CSS}</style>
  <header><nav class="desk"><a href="#p">Plans</a> <a href="#f">Address</a></nav><p class="phone">${w.phone}</p></header>
  <main><h1>${letters}</h1><a class="up">${w.button}</a><span class="sr">Opens a form</span>
  <blockquote>${w.quote ?? QUOTES[visit % 2]}</blockquote>
  ${w.plans.map((plan) => `<article><h2 class="new">${plan}</h2><p>Two classes a week for <b>${w.price}</b> a month</p></article>`).join('')}
  <div class="track"><p>First slide</p><p>${w.slide}</p></div>
  <h3>Do I need a mat?</h3><div class="fold"><p>${w.answer}</p></div>
  <input placeholder="${w.placeholder}"><select><option>Morning</option><option>${w.option}</option></select>
  <x-hours></x-hours>${w.extra}<p class="late">${w.late}</p></main><footer>${w.footer}</footer>
  <script>document.querySelector('x-hours').attachShadow({mode:'open'}).innerHTML='<p>Open from 7 to 21</p>'</script>${w.reveal}</html>`;
}

/** The same page as another author would write it: no split letters, capitals typed, header last, closed answer with display:none. */
function clone(visit, wrong = {}) {
  const w = { ...RIGHT, ...wrong };
  return `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Studio</title><style>${CSS}</style>
  <main><h1>${w.title}</h1><a>${w.button.toUpperCase()}</a><i class="sr">Opens a form</i>
  <div>${w.quote ?? QUOTES[visit % 2]}</div>
  ${w.plans.map((plan) => `<section><h2>${plan}${w.badge ? `<span> (${w.badge})</span>` : ''}</h2><div>Two classes a week for ${w.price} a month</div></section>`).join('')}
  <div class="track"><p>First slide</p><p>${w.slide}</p></div>
  <h3>Do I need a mat?</h3><div hidden>${w.answer}</div>
  <input placeholder="${w.placeholder}"><select><option>Morning</option><option>${w.option}</option></select>
  <p>Open from 7 to 21</p>${w.extra}<p class="late">${w.late}</p></main><footer>${w.footer}</footer>
  <header><p class="phone">${w.phone}</p><nav class="desk"><a href="#p">Plans</a> <a href="#f">Address</a></nav></header>${w.reveal}</html>`;
}

// Each error, and exactly how it must be reported: [kind, original, clone].
const WRONG = {
  'an invented sentence': [{ extra: '<p>Trusted by 500 clients</p>' }, ['invented', '', 'Trusted by 500 clients']],
  'a lost plan': [{ plans: ['Plan 1'] }, ['lost', 'Plan 2 (new) Two classes a week for R$ 97 a month', '']],
  'a lost button': [{ button: '' }, ['lost', 'BOOK A CLASS', '']],
  'one changed digit in a price': [{ price: 'R$ 91' }, ['changed', '97', '91']],
  'a reworded title over split letters': [{ title: 'Pilates for people in no hurry' }, ['changed', 'a', 'no']],
  'a closed answer that says the opposite': [{ answer: 'Yes. We lend you one.' }, ['changed', 'No.', 'Yes.']],
  'a lost closed answer': [{ answer: '' }, ['lost', 'No. We lend you one.', '']],
  'a changed slide that is off screen': [{ slide: 'Third slide' }, ['changed', 'Second', 'Third']],
  'a changed placeholder': [{ placeholder: 'Your phone' }, ['changed', 'email', 'phone']],
  'a changed option in a closed list': [{ option: 'Night' }, ['changed', 'Evening', 'Night']],
  'text the original keeps in CSS, lost': [{ badge: '' }, ['lost', '(new)', '']],
  'a lost space': [{ footer: 'Rua Um,10' }, ['spacing', 'Um, 10', 'Um,10']],
  'text that never fades in': [{ reveal: '' }, ['hidden', 'See you soon', 'See you soon']],
};

const pages = {
  '/original': original,
  '/clone': (visit) => clone(visit),
  // The original has text of its own that the clone cannot know.
  '/unseen-quote': (visit) => clone(visit, { quote: '“Best prices”, Caio' }),
  '/phone-wrong': (visit) => clone(visit, { phone: 'Call us today' }),
  '/hidden-extra': (visit) => clone(visit, { extra: '<p hidden>Bring a towel</p>' }),
  '/banner': (visit) => original(visit, { extra: '<aside id="cookies">We use cookies</aside>' }),
  '/one-shot': (visit) => clone(visit, { extra: visit === 1 ? '<p>3 people booked today</p>' : '' }),
  '/no-text': () => '<!doctype html><body><p hidden>Loading</p><img alt="A studio">',
  '/no-text-too': () => '<!doctype html><body><p hidden>Loading</p><img alt="A studio">',
  '/inner': (visit) => `<!doctype html><style>*{margin:0}</style><div style="height:100vh;overflow:auto"><div style="height:4000px">Text ${visit}</div></div>`,
  '/labels': (visit) => clone(visit).replace('<title>Studio', '<title>My clone').replace('<h1>', '<img alt="Added by the clone"><h1>'),
};
Object.values(WRONG).forEach(([wrong], i) => { pages[`/wrong-${i}`] = (visit) => clone(visit, wrong); });

let server;
let base;
let out;
let visits = {};

before(async () => {
  server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const status = { '/login': 401, '/blocked': 403 }[pathname] ?? (pages[pathname] ? 200 : 404);
    visits[pathname] = (visits[pathname] ?? 0) + 1;
    response.writeHead(status, { 'content-type': 'text/html; charset=utf-8' });
    // Refusals carry a full page on purpose: only the status says it is not the real one.
    response.end((pages[pathname] ?? original)(visits[pathname]));
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  base = `http://127.0.0.1:${server.address().port}`;
  out = mkdtempSync(join(tmpdir(), 'text-compare-'));
});
after(() => {
  server.close();
  rmSync(out, { recursive: true, force: true });
});

const compare = (path, options = {}) => {
  visits = {};
  return compareText({ original: `${base}/original`, clone: `${base}${path}`, out, settle: 50, drift: 0, confirm: 1, widths: [1440], ...options });
};
const found = (entry) => entry.findings.map((finding) => [finding.kind, finding.original, finding.clone]);

test('a faithful clone with other HTML passes at both widths while the original changes', async () => {
  const report = await compare('/clone', { widths: [1440, 390] });
  assert.equal(report.verdict, 'pass', JSON.stringify(report.widths, null, 1));
  for (const entry of report.widths) {
    assert.ok(entry.changesByItself.length > 0, 'the original must really change, or this test proves nothing');
    assert.ok(entry.hiddenLetters.original > 20 && entry.hiddenLetters.clone > 20, 'hidden text must have been read');
  }
  const text = readFileSync(join(out, 'original-1440.txt'), 'utf8');
  for (const part of ['BOOK A CLASS', 'Open from 7 to 21', 'Plan 1 (new)', 'Your email', 'No. We lend you one.', 'See you soon']) assert.ok(text.includes(part), part);
});

for (const [i, [name, [, expected]]] of Object.entries(WRONG).entries()) {
  test(`rejects ${name}`, async () => {
    const report = await compare(`/wrong-${i}`);
    assert.equal(report.verdict, 'fail');
    assert.ok(report.widths[0].changesByItself.length > 0);
    // Exactly this error and no other: a false alarm elsewhere would hide a blind spot here.
    const all = found(report.widths[0]);
    assert.ok(all.length > 0 && all.every((finding) => JSON.stringify(finding) === JSON.stringify(expected)), JSON.stringify(all));
  });
}

test('rejects text that only the phone shows, at both widths', async () => {
  const report = await compare('/phone-wrong', { widths: [390] });
  // The two pages keep the header at opposite ends of the HTML, so it is a loss and an addition.
  assert.deepEqual(found(report.widths[0]), [['lost', 'Call us now', ''], ['invented', '', 'Call us today']]);
  // At 1440px the same text is there but hidden; it is still the wrong text.
  assert.equal((await compare('/phone-wrong')).verdict, 'fail');
});

test('invented text that shows up in one visit only is not cleared by the next', async () => {
  const report = await compare('/one-shot');
  assert.deepEqual(found(report.widths[0]), [['invented', '', '3 people booked today']]);
});

test('a changing text the original never showed is not settled, and never a match', async () => {
  const report = await compare('/unseen-quote');
  assert.equal(report.verdict, 'inconclusive');
  assert.deepEqual(found(report.widths[0]).map(([kind]) => kind), ['unsettled']);
});

test('hidden text only the clone has must be confirmed by a person; a typo is refused', async () => {
  const report = await compare('/hidden-extra');
  assert.equal(report.verdict, 'inconclusive');
  assert.deepEqual(found(report.widths[0]), [['hidden-extra', '', 'Bring a towel']]);
  assert.equal((await compare('/hidden-extra', { allowHidden: ['Bring a towel'] })).verdict, 'pass');
  assert.match((await compare('/hidden-extra', { allowHidden: ['Bring a tovel'] })).reason, /not in the clone/);
});

test('--hide leaves a banner out; a selector that matches nothing is refused', async () => {
  const banner = { original: `${base}/banner` };
  assert.equal((await compare('/clone', banner)).verdict, 'fail');
  assert.equal((await compare('/clone', { ...banner, hide: ['#cookies'] })).verdict, 'pass');
  assert.equal((await compare('/clone', { ...banner, hide: ['#cookeis'] })).verdict, 'inconclusive');
});

test('titles and labels are listed, and do not fail the clone', async () => {
  const report = await compare('/labels');
  assert.equal(report.verdict, 'pass');
  assert.deepEqual(report.widths[0].labels, { onlyInOriginal: ['page title: Studio'], onlyInClone: ['alt: Added by the clone', 'page title: My clone'] });
});

for (const [name, from, to, reason] of [
  ['an original behind a login', '/login', '/clone', /401/],
  ['an original that blocks us', '/blocked', '/clone', /403/],
  ['a clone that is not there', '/original', '/missing', /404/],
  ['two pages that show no text', '/no-text', '/no-text-too', /shows no text/],
  ['a page that scrolls inside a container', '/inner', '/inner?copy', /inner container/],
  ['the same address twice', '/original', '/original', /same address/],
]) {
  test(`does not call it a match: ${name}`, async () => {
    const report = await compare(to, { original: base + from });
    assert.equal(report.verdict, 'inconclusive');
    assert.match(report.reason ?? report.widths[0].reason, reason);
    // The report on disk must be this run's, not the last good one's.
    assert.equal(JSON.parse(readFileSync(join(out, 'text-report.json'), 'utf8')).verdict, 'inconclusive');
  });
}

test('the command exits 0, 1 and 2', async () => {
  const run = (...args) => new Promise((done) => {
    visits = {};
    execFile(process.execPath, [CLI, '--out', out, '--settle', '50', '--drift', '0', '--confirm', '1', '--widths', '1440', ...args], (error, stdout, stderr) => done({ code: error?.code ?? 0, text: stdout + stderr }));
  });
  const pair = (path) => ['--original', `${base}/original`, '--clone', `${base}${path}`];
  const good = await run(...pair('/clone'));
  assert.equal(good.code, 0, good.text);
  const bad = await run(...pair('/wrong-0'));
  assert.equal(bad.code, 1, bad.text);
  assert.match(bad.text, /INVENTED.*\n.*Trusted by 500 clients/);
  assert.equal((await run(...pair('/hidden-extra'))).code, 2);
  assert.equal((await run(...pair('/hidden-extra'), '--allow-hidden', 'Bring a towel')).code, 0);
  assert.equal((await run(...pair('/missing'))).code, 2);
  assert.equal((await run()).code, 2);
  assert.equal((await run(...pair('/clone'), '--no-such-flag')).code, 2);
});
