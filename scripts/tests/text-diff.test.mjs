import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diff, judgeText, textOf, toStream } from '../lib/text-diff.mjs';

/** Each string is one element; `(…)` marks it hidden. Stacked 40px apart unless `place` says otherwise. */
const page = (lines, place = (i) => i * 40) => toStream(lines.map((line, i) => {
  const hidden = /^\((.*)\)$/s.exec(line);
  return { text: hidden ? hidden[1] : line, boundary: true, visible: !hidden, x: 0, y: place(i) };
}));
const kinds = (result) => result.findings.map(({ kind, original, clone }) => [kind, original, clone]);
const BASE = ['Pilates for people in a hurry', 'Book a class', 'Plan 1', 'Two classes', 'Plan 2', 'Two classes', '(Do I need a mat? No.)', 'Rua Um, 10'];
const judge = (lines, options) => judgeText([page(BASE), page(BASE)], [page(lines)], options);
const edit = (change) => { const lines = [...BASE]; change(lines); return lines; };

test('the same text passes', () => {
  assert.deepEqual(judge(BASE), { verdict: 'pass', findings: [], changesByItself: [] });
});

for (const [name, change, expected] of [
  ['a lost line', (l) => l.splice(1, 1), ['lost', 'Book a class', '']],
  ['a lost line that repeats elsewhere', (l) => l.splice(5, 1), ['lost', 'Two classes', '']],
  ['an invented line', (l) => l.splice(2, 0, 'Trusted by 500 clients'), ['invented', '', 'Trusted by 500 clients']],
  ['an invented line at the very end', (l) => l.push('Made with love'), ['invented', '', 'Made with love']],
  ['a lost first line', (l) => l.splice(0, 1), ['lost', 'Pilates for people in a hurry', '']],
  ['one changed letter', (l) => { l[7] = 'Rua Um, 16'; }, ['changed', '10', '16']],
  ['a changed accent', (l) => { l[7] = 'Rúa Um, 10'; }, ['changed', 'Rua', 'Rúa']],
  ['a changed capital', (l) => { l[1] = 'Book a Class'; }, ['changed', 'class', 'Class']],
  ['a lost space', (l) => { l[1] = 'Book aclass'; }, ['spacing', 'a class', 'aclass']],
  ['text hidden by the clone', (l) => { l[1] = '(Book a class)'; }, ['hidden', 'Book a class', 'Book a class']],
  ['text shown by the clone', (l) => { l[6] = 'Do I need a mat? No.'; }, ['shown', 'Do I need a mat? No.', 'Do I need a mat? No.']],
  ['a lost hidden answer', (l) => l.splice(6, 1), ['lost', 'Do I need a mat? No.', '']],
  ['a reworded hidden answer', (l) => { l[6] = '(Do I need a mat? Yes.)'; }, ['changed', 'No.', 'Yes.']],
]) {
  test(`rejects ${name}`, () => {
    const result = judge(edit(change));
    assert.equal(result.verdict, 'fail');
    assert.deepEqual(kinds(result), [expected]);
  });
}

test('how the HTML cuts the text does not matter', () => {
  const letters = toStream([...'Book a class'].map((text) => ({ text, boundary: true, visible: true, x: 0, y: 0 })));
  assert.equal(judgeText([page(['Book a class'])], [letters]).verdict, 'pass');
  assert.equal(judgeText([letters], [page(['Book a class'])]).verdict, 'pass');
  assert.equal(judgeText([letters], [page(['Book a glass'])]).verdict, 'fail');
});

test('the same text at the same place passes in any order; swapped places fail', () => {
  const original = ['Ana, Rio', 'Great studio', 'Bia, Recife', 'Lovely people'];
  const order = [2, 3, 0, 1];
  const moved = order.map((i) => original[i]);
  assert.equal(judgeText([page(original)], [page(moved, (i) => order[i] * 40)]).verdict, 'pass');
  const swapped = judgeText([page(original)], [page(['Bia, Recife', 'Great studio', 'Ana, Rio', 'Lovely people'])]);
  assert.equal(swapped.verdict, 'fail');
  // Letters that only trade places inside a split word are a different word.
  const split = (word) => toStream([...word].map((text, i) => ({ text, boundary: true, visible: true, x: i * 12, y: 0 })));
  assert.equal(judgeText([split('cat')], [split('act')]).verdict, 'fail');
});

test('text the original changes by itself: seen passes, never seen is not settled, beside it still fails', () => {
  const with_ = (quote, rest = 'Fixed text') => page(['Clients', quote, rest]);
  const originals = [with_('Great studio'), with_('Lovely people')];
  assert.deepEqual(judgeText(originals, [with_('Lovely people')]).findings, []);
  assert.deepEqual(judgeText(originals, [with_('Lovely people')]).changesByItself, ['Great studio']);
  const unseen = judgeText(originals, [with_('Best prices')]);
  assert.equal(unseen.verdict, 'inconclusive');
  assert.deepEqual(kinds(unseen), [['unsettled', 'Great studio', 'Best prices']]);
  assert.equal(judgeText(originals, [with_('Best prices'), with_('Great studio')]).verdict, 'pass');
  const wrong = judgeText(originals, [with_('Lovely people', 'Fixed test')]);
  assert.deepEqual([wrong.verdict, kinds(wrong)], ['fail', [['changed', 'text', 'test']]]);
});

test('invented text that comes and goes is not cleared by a clean reading', () => {
  assert.equal(judgeText([page(BASE), page(BASE)], [page([...BASE, '3 people booked today']), page(BASE)]).verdict, 'fail');
});

test('a carousel: another slide on screen passes, a slide that is always hidden does not', () => {
  const slides = (shown) => page(['One fine day', 'Two fine days', 'Three fine days'].map((text, i) => (i === shown ? text : `(${text})`)));
  assert.equal(judgeText([slides(0), slides(1)], [slides(1)]).verdict, 'pass');
  assert.equal(judgeText([slides(0), slides(1)], [slides(2)]).verdict, 'fail');
  assert.equal(judgeText([slides(0), slides(1)], [slides(2), slides(0)]).verdict, 'pass');
});

test('hidden text only the clone has is not settled until someone confirms it', () => {
  const extra = [...BASE, '(Skip to content)'];
  const result = judge(extra);
  assert.equal(result.verdict, 'inconclusive');
  assert.deepEqual(kinds(result), [['hidden-extra', '', 'Skip to content']]);
  assert.equal(judge(extra, { allowHidden: ['Skip to content'] }).verdict, 'pass');
  assert.equal(judge(extra, { allowHidden: ['Skip to'] }).verdict, 'inconclusive');
  // --allow-hidden is no way to wave through text a visitor sees.
  assert.equal(judge([...BASE, 'Skip to content'], { allowHidden: ['Skip to content'] }).verdict, 'fail');
});

test('hidden text may belong to another width, on either side', () => {
  const menu = page(['Open menu']);
  const withMenu = page([...BASE, '(Open menu)']);
  const elsewhere = { originals: [menu], clones: [menu] };
  assert.equal(judgeText([page(BASE)], [withMenu], { elsewhere }).verdict, 'pass');
  assert.equal(judgeText([withMenu], [page(BASE)], { elsewhere }).verdict, 'pass');
  assert.equal(judgeText([withMenu], [page(BASE)]).verdict, 'fail');
  assert.equal(judgeText([page(BASE)], [page([...BASE, 'Open menu'])], { elsewhere }).verdict, 'fail');
});

test('a hidden second copy of a text the clone shows is no loss; the clone showing neither is', () => {
  const copies = page(['(Book a class)', 'Plans', 'Book a class']);
  assert.equal(judgeText([copies], [page(['Plans', 'Book a class'], (i) => (i + 1) * 40)]).verdict, 'pass');
  assert.equal(judgeText([page(['Plans', 'Book a class'])], [copies]).verdict, 'pass');
  assert.deepEqual(kinds(judgeText([copies], [page(['Plans'], () => 40)])), [['lost', 'Book a class Book a class', '']]);
});

test('a rewritten sentence is reported whole, a changing one with common words is not settled', () => {
  const [was, is] = ['Encouraging people to walk more', 'We set out a challenge for Manchester'];
  assert.deepEqual(kinds(judgeText([page(['Work', was, 'End'])], [page(['Work', is, 'End'])])), [['changed', was, is]]);
  const originals = [page(['Great studio, Ana', 'End']), page(['Great people, Ana', 'End'])];
  assert.equal(judgeText(originals, [page(['Best prices, Caio', 'End'])]).verdict, 'inconclusive');
});

test('invisible characters and icon glyphs are not text', () => {
  assert.equal(judge(edit((l) => { l[1] = 'Book\u00a0a cl\u00adass\u200b \ue801'; })).verdict, 'pass');
});

test('diff: what lies between the reported stretches is equal, on random text', () => {
  let seed = 7;
  const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const words = ['a', 'ab', 'ba', 'abc', 'cab', 'b'];
  for (let round = 0; round < 3000; round++) {
    const make = () => toStream(Array.from({ length: random(14) }, () => ({ text: `${words[random(6)]}${random(3) ? ' ' : ''}`, boundary: random(3) === 0, visible: random(4) > 0, x: 0, y: 0 })));
    const [A, B] = [make(), make()];
    let [a, b] = [0, 0];
    for (const hunk of [...diff(A, B), { a0: A.char.length, b0: B.char.length }]) {
      assert.ok(hunk.a0 >= a && hunk.b0 >= b);
      assert.equal(A.token.slice(a, hunk.a0).join(), B.token.slice(b, hunk.b0).join(), `${textOf(A)} / ${textOf(B)}`);
      [a, b] = [hunk.a1, hunk.b1];
    }
    assert.equal(diff(A, B).length === 0, A.token.join() === B.token.join());
  }
});

test('a long page rewritten from top to bottom still gets an answer', () => {
  const long = (word) => page(Array.from({ length: 2000 }, (_, i) => `${word} ${i * 7919} paragraph`));
  const result = judgeText([long('alpha')], [long('omega')]);
  assert.equal(result.verdict, 'fail');
});
