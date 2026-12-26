/** The rules behind `npm run platform`, without a browser. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { leftovers, PLATFORMS, rankSwitches, readSrcset, switchesIn, widthsToCompare } from '../lib/platforms.mjs';

test('every spelling of a media query gives the last width before the change', () => {
  const spellings = {
    'screen and (max-width: 991px)': [991], '(min-width: 992px)': [991], '(max-width: 809.98px)': [809], '(min-width: 810px) and (max-width: 1199.98px)': [809, 1199],
    '(width <= 640px)': [640], '(width < 640px)': [639], '(width >= 64rem)': [1023], '(width > 640px)': [640], '(40em <= width < 1024px)': [1023, 639], '(1024px >= width)': [1024],
    'only screen and (MAX-WIDTH:767px)': [767], '(max-device-width: 480px)': [], '(max-width: 99999px)': [], '(max-height: 500px)': [], print: [], 'print and (max-width: 600px)': [], '(hover: hover)': [],
  };
  for (const [media, expected] of Object.entries(spellings)) assert.deepEqual(switchesIn(media).sort((a, b) => a - b), expected.sort((a, b) => a - b), media);
});

test('the widths most rules depend on come first, and unused ones do not count', () => {
  assert.deepEqual(rankSwitches([['(max-width: 767px)', 2], ['(min-width: 992px)', 5], ['(max-width: 991px)', 4], ['(max-width: 1100px)', 0]]), [{ width: 991, rules: 9 }, { width: 767, rules: 2 }]);
});

test('a clone is compared on both sides of each change', () => {
  assert.deepEqual(widthsToCompare([991, 767, 479]), [1440, 992, 991, 768, 767, 480, 479, 390]);
  assert.deepEqual(widthsToCompare([]), [1440, 390]);
  assert.deepEqual(widthsToCompare([1920, 200]), [1440, 390], 'a width nobody can photograph usefully is left out');
});

test('a srcset is cut into addresses, also the way Framer writes it', () => {
  assert.deepEqual(readSrcset('https://a.co/x.jpg?w=1&h=2 512w,https://a.co/y.jpg 1024w, /z.jpg 2x'), ['https://a.co/x.jpg?w=1&h=2', 'https://a.co/y.jpg', '/z.jpg']);
  assert.deepEqual(readSrcset('/only.jpg'), ['/only.jpg']);
  assert.deepEqual(readSrcset('/a,b.jpg 1.5x, /c.jpg'), ['/a,b.jpg', '/c.jpg']);
});

test('what belongs to the original is told apart from what does not', () => {
  const judge = (files, forms = [], original = {}) => leftovers({ files, forms }, { files: [], forms: [], ...original }, 'https://www.studio.com/').problems.map(({ kind }) => kind);
  const site = 'loaded from the original site';
  assert.deepEqual(judge(['https://studio.com/a.png']), [site]);
  assert.deepEqual(judge(['https://cdn.studio.com/a.png']), [site]);
  assert.deepEqual(judge(['https://mystudio.com/a.png', 'http://localhost:4321/a.png', 'data:image/png;base64,AA', 'blob:x']), []);
  assert.deepEqual(judge(['https://cdn.prod.website-files.com/1/a.png']), ['loaded from Webflow']);
  assert.deepEqual(judge(['https://framerusercontent.com/images/a.png', 'https://app.framerstatic.com/a.mjs']), ['loaded from Framer', 'loaded from Framer']);
  assert.deepEqual(judge(['https://i0.wp.com/studio.com/a.png']), ['loaded from WordPress']);
  const tag = 'https://www.googletagmanager.com/gtag/js?id=G-1';
  assert.deepEqual(judge([tag], [], { files: [tag] }), ['the same outside file as the original']);
  assert.deepEqual(judge(['https://www.googletagmanager.com/gtag/js?id=G-2'], [], { files: [tag] }), [], 'an account of our own');
  const font = 'https://fonts.gstatic.com/s/inter.woff2';
  assert.deepEqual(leftovers({ files: [font], forms: [] }, { files: [font], forms: [] }, 'https://studio.com'), { problems: [], shared: ['fonts.gstatic.com'] });
  assert.deepEqual(judge(['https://storage.googleapis.com/studio/a.png'], [], { files: ['https://storage.googleapis.com/studio/a.png'] }), ['the same outside file as the original'], 'their upload is no library');
  const list = 'https://news.example/subscribe?list=9';
  const sends = 'a form that sends to the original';
  assert.deepEqual(judge([], ['https://studio.com/send']), [sends]);
  assert.deepEqual(judge([], [list], { forms: [list] }), [sends]);
  assert.deepEqual(judge([], [list, 'http://localhost:4321/']), []);
});

test('every trap the tool names is explained in the recipe it points at', () => {
  for (const { name, recipe, watch } of Object.values(PLATFORMS)) {
    const text = readFileSync(new URL(`../../.claude/skills/clone-website/references/${recipe}`, import.meta.url), 'utf8');
    for (const [selector, trap] of watch) assert.ok(text.includes(`- **${trap}**`), `${name}: ${recipe} does not explain "${trap}" (${selector})`);
  }
});
