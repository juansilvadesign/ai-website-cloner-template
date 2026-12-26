import assert from 'node:assert/strict';
import { test } from 'node:test';
import { judge as judgeAll, measureNoise } from '../lib/pixel-diff.mjs';

const WIDTH = 160;
/** Most cases need a single photograph of the clone. */
const judge = (originals, clone) => judgeAll(originals, [clone]);

/** White image with filled rectangles: [x, y, width, height, grey]. */
function image(rectangles = [], height = 160) {
  const data = Buffer.alloc(WIDTH * height * 3, 255);
  for (const [x, y, w, h, grey] of rectangles) {
    for (let row = y; row < y + h; row++) data.fill(grey, (row * WIDTH + x) * 3, (row * WIDTH + x + w) * 3);
  }
  return { width: WIDTH, height, data };
}
const BLOCK = [16, 96, 48, 32, 40]; // still content
const flicker = (grey) => [96, 16, 32, 32, grey]; // content that changes by itself

test('identical images pass with nothing failing', () => {
  const result = judge([image([BLOCK]), image([BLOCK])], image([BLOCK]));
  assert.equal(result.verdict, 'pass');
  assert.equal(result.failingPixels, 0);
  assert.equal(result.noiseShare, 0);
});

test('the noise margin is what saves a faithful clone caught in a third state', () => {
  const clone = image([BLOCK, flicker(210)]);
  const moving = judge([image([BLOCK, flicker(200)]), image([BLOCK, flicker(230)])], clone);
  assert.ok(moving.noiseShare > 0);
  assert.equal(moving.verdict, 'pass');
  // Same clone, original that never moves: the difference is now the clone's fault.
  assert.equal(judge([image([BLOCK, flicker(200)]), image([BLOCK, flicker(200)])], clone).verdict, 'fail');
});

test('noise is an amount, not an amnesty: a bigger error inside a flickering area fails', () => {
  const originals = [image([BLOCK, flicker(200)]), image([BLOCK, flicker(230)])];
  const result = judge(originals, image([BLOCK, flicker(20)]));
  assert.equal(result.verdict, 'fail');
  const [box] = result.failingBoxes;
  assert.ok(box.x >= 96 - 16 && box.x + box.width <= 128 + 16, JSON.stringify(box));
});

test('noise in one place does not excuse an error elsewhere', () => {
  const originals = [image([BLOCK, flicker(0)]), image([BLOCK, flicker(255)])];
  const result = judge(originals, image([flicker(0)])); // the still block is missing
  assert.equal(result.verdict, 'fail');
  assert.deepEqual(result.failingBoxes.map(({ x, y, width, height }) => ({ x, y, width, height })), [{ x: 16, y: 96, width: 48, height: 32 }]);
});

test('a small error is not diluted by a long page', () => {
  const height = 20_000;
  const small = [32, 19_000, 5, 5, 0]; // 25 of 3.2 million pixels
  const result = judge([image([], height), image([], height)], image([small], height));
  assert.equal(result.verdict, 'fail');
  assert.ok(result.failingPixels / (WIDTH * height) < 0.00001);
});

test('a longer or a shorter clone fails, even in plain background', () => {
  const originals = [image(), image()];
  assert.equal(judge(originals, image([], 176)).verdict, 'fail');
  assert.equal(judge(originals, image([], 144)).verdict, 'fail');
});

test('a page that moves too much is inconclusive, not a pass', () => {
  const all = (grey) => image([[0, 0, WIDTH, 160, grey]]);
  const result = judge([all(0), all(255)], all(128));
  assert.equal(result.verdict, 'inconclusive');
  assert.equal(result.blindShare, 1);
});

test('unjudged areas are listed on a passing page', () => {
  const originals = [image([BLOCK, flicker(0)]), image([BLOCK, flicker(255)])];
  const result = judge(originals, image([BLOCK, flicker(120)]));
  assert.equal(result.verdict, 'pass');
  assert.equal(result.blindBoxes.length, 1);
});

test('one photograph is refused', () => {
  assert.throws(() => measureNoise([image()]), /at least two/);
});

// A float seen at two heights; the clone's photographs caught it 12px lower, then back in range.
const float = (y) => image([BLOCK, [96, y, 32, 16, 0]]);

test('a float caught slightly outside its photographed range is excused by the next photograph', () => {
  const originals = [float(16), float(24)];
  assert.equal(judgeAll(originals, [float(40)]).verdict, 'fail');
  assert.equal(judgeAll(originals, [float(40), float(20)]).verdict, 'pass');
});

test('next to a float, an error that stays put still fails', () => {
  const originals = [float(16), float(24)];
  const wrong = (y) => image([BLOCK, [96, y, 32, 16, 0], [96, 56, 32, 8, 0]]);
  assert.equal(judgeAll(originals, [wrong(40), wrong(20), wrong(16)]).verdict, 'fail');
});

test('something that moves only in the clone fails, however many photographs', () => {
  const originals = [image([BLOCK]), image([BLOCK])];
  assert.equal(judgeAll(originals, [float(16), float(60), float(100)]).verdict, 'fail');
});

test('a glitch in one photograph of the clone does not fail it; the real error still shows alone', () => {
  const originals = [image([BLOCK]), image([BLOCK])];
  const glitch = [96, 16, 32, 8, 120];
  const error = [16, 16, 16, 16, 0];
  assert.equal(judgeAll(originals, [image([BLOCK, glitch]), image([BLOCK])]).verdict, 'pass');
  const result = judgeAll(originals, [image([BLOCK, error, glitch]), image([BLOCK, error])]);
  assert.equal(result.verdict, 'fail');
  assert.deepEqual(result.failingBoxes.map(({ x, y }) => ({ x, y })), [{ x: 16, y: 16 }]);
});
