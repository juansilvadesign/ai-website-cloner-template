/**
 * text-diff.mjs — decide whether a clone has exactly the text of its original.
 *
 * Works on what text-compare.mjs reads from a page: pieces of text in document
 * order, each with whether a visitor can see it and where it sits. Nothing here
 * touches a browser.
 *
 * The rules:
 *   1. Text is compared letter by letter with the spaces set aside, so it does
 *      not matter how the HTML cuts it up (one <h1>, or one <span> per letter).
 *      A space that exists on one side only is reported on its own.
 *   2. The original is read more than once. Text that changes between readings
 *      is the page's own; the clone must show something the original showed. If
 *      it never did, that is "not settled", not a match.
 *   3. The same text in another place of the HTML is fine only if it is at the
 *      same place on the screen, or on neither screen.
 *   4. Hidden text only has to exist on the other page, at any width: sites keep
 *      a second copy of a text for the phone. But text the clone keeps hidden and
 *      the original never had is "not settled": the original may only add it
 *      after a click. A person has to look.
 */

/** Zero width characters, soft hyphens and icon-font glyphs: nobody reads them. */
const UNREADABLE = /[\u00AD\u200B-\u200F\u2060\uFE0E\uFE0F\uFEFF\uE000-\uF8FF]/g;
const SAME_PLACE = 4;
/** Above this many edits, a stretch is reported as replaced as a whole. */
const MAX_EDITS = 2000;

// ---------------------------------------------------------------- stream

/**
 * A page as one stream of letters. `gap[i]` is what stands before letter i:
 * '' nothing, ' ' a space, '\n' an element boundary, which looks like either.
 */
export function toStream(pieces) {
  const stream = { char: [], token: [], gap: [], visible: [], x: [], y: [] };
  let gap = '\n';
  for (const piece of pieces) {
    if (piece.boundary) gap = '\n';
    for (const char of piece.text.normalize('NFC').replace(UNREADABLE, '')) {
      if (/\s/.test(char)) { gap ||= ' '; continue; }
      stream.char.push(char);
      // Hidden and visible letters never match, so a page with a copy of each is not paired crosswise.
      stream.token.push(piece.visible ? char : `hidden ${char}`);
      stream.gap.push(gap);
      stream.visible.push(piece.visible);
      stream.x.push(piece.x);
      stream.y.push(piece.y);
      gap = '';
    }
  }
  return stream;
}

const key = (stream, from, to) => stream.char.slice(from, to).join('');

/** Readable text of a stretch. */
export function textOf(stream, from = 0, to = stream.char.length, lineBreak = ' ') {
  let text = '';
  for (let i = from; i < to; i++) {
    const gap = stream.gap[i] === '\n' ? lineBreak : stream.gap[i];
    text += (i === from ? '' : gap) + stream.char[i];
  }
  return text;
}

/** The words just before letter `at`, to find the place on the page. */
function before(stream, at) {
  let from = Math.max(0, at - 40);
  while (from > 0 && from < at && stream.gap[from] === '') from++;
  return textOf(stream, from, at);
}

/** Cut a stretch at element boundaries, and where visible text meets hidden text. */
function linesOf(stream, from = 0, to = stream.char.length) {
  const lines = [];
  for (let i = from; i < to; i++) {
    const last = lines.at(-1);
    if (last && stream.gap[i] !== '\n' && stream.visible[i] === last.visible) last.to = i + 1;
    else lines.push({ from: i, to: i + 1, visible: stream.visible[i], x: stream.x[i], y: stream.y[i] });
  }
  for (const line of lines) {
    line.key = key(stream, line.from, line.to);
    line.text = textOf(stream, line.from, line.to);
  }
  return lines;
}

// ---------------------------------------------------------------- diff

/** Myers' shortest edit script over a[a0,a1) and b[b0,b1). Null when it needs too many edits. */
function shortestEdit(a, b, a0, a1, b0, b1) {
  const [n, m] = [a1 - a0, b1 - b0];
  const max = Math.min(n + m, MAX_EDITS);
  const reach = new Int32Array(2 * max + 3);
  const at = max + 1;
  const trace = [];
  for (let d = 0; d <= max; d++) {
    trace.push(reach.slice(at - d - 1, at + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && reach[at + k - 1] < reach[at + k + 1]) ? reach[at + k + 1] : reach[at + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[a0 + x] === b[b0 + y]) { x++; y++; }
      reach[at + k] = x;
      if (x >= n && y >= m) return walkBack(trace, n, m, a0, b0);
    }
  }
  return null;
}

function walkBack(trace, n, m, a0, b0) {
  const edits = [];
  let [x, y] = [n, m];
  for (let d = trace.length - 1; d > 0; d--) {
    const before = trace[d];
    const get = (k) => before[k + d + 1];
    const k = x - y;
    const down = k === -d || (k !== d && get(k - 1) < get(k + 1));
    const px = down ? get(k + 1) : get(k - 1);
    const py = px - (down ? k + 1 : k - 1);
    edits.push({ a0: a0 + px, a1: a0 + px + (down ? 0 : 1), b0: b0 + py, b1: b0 + py + (down ? 1 : 0) });
    [x, y] = [px, py];
  }
  return edits.reverse();
}

/** Lines that appear exactly once on each side and in the same order. They keep a rewrite from matching letters across paragraphs. */
function anchors(A, B, a0, a1, b0, b1) {
  const once = (stream, from, to) => {
    const seen = new Map();
    for (const line of linesOf(stream, from, to)) {
      const name = `${line.visible} ${line.key}`;
      seen.set(name, seen.has(name) ? null : line);
    }
    return seen;
  };
  const inB = once(B, b0, b1);
  const pairs = [...once(A, a0, a1)].filter(([text, line]) => line && inB.get(text)).map(([text, line]) => ({ a: line, b: inB.get(text) }));
  // Longest run of pairs that also grows in B.
  const tails = [];
  for (const pair of pairs) {
    let [low, high] = [0, tails.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (tails[middle].b.from < pair.b.from) low = middle + 1; else high = middle;
    }
    pair.previous = tails[low - 1];
    tails[low] = pair;
  }
  const chain = [];
  for (let pair = tails.at(-1); pair; pair = pair.previous) chain.push(pair);
  return chain.reverse();
}

/** Stretches where two streams differ, in order, widened to whole words. */
export function diff(A, B) {
  const edits = [];
  const stretch = (a0, a1, b0, b1, anchored) => {
    while (a0 < a1 && b0 < b1 && A.token[a0] === B.token[b0]) { a0++; b0++; }
    while (a0 < a1 && b0 < b1 && A.token[a1 - 1] === B.token[b1 - 1]) { a1--; b1--; }
    if (a0 === a1 && b0 === b1) return;
    if (a0 === a1 || b0 === b1) { edits.push({ a0, a1, b0, b1 }); return; }
    const fixed = anchored ? [] : anchors(A, B, a0, a1, b0, b1);
    if (fixed.length > 0) {
      let [a, b] = [a0, b0];
      for (const pair of fixed) {
        stretch(a, pair.a.from, b, pair.b.from, true);
        [a, b] = [pair.a.to, pair.b.to];
      }
      stretch(a, a1, b, b1, true);
      return;
    }
    edits.push(...shortestEdit(A.token, B.token, a0, a1, b0, b1) ?? [{ a0, a1, b0, b1 }]);
  };
  stretch(0, A.char.length, 0, B.char.length, false);
  return wholeSentences(A, B, wholeWords(A, B, edits)).map((hunk) => dropEqualWords(A, B, hunk));
}

function wholeWords(A, B, edits) {
  const merged = [];
  const joins = (i, j) => A.gap[i] === '' || B.gap[j] === '';
  for (const [index, edit] of edits.entries()) {
    const hunk = { ...edit };
    const last = merged.at(-1);
    const next = edits[index + 1] ?? { a0: A.char.length, b0: B.char.length };
    while (hunk.a0 > (last?.a1 ?? 0) && hunk.b0 > (last?.b1 ?? 0) && joins(hunk.a0, hunk.b0)) { hunk.a0--; hunk.b0--; }
    while (hunk.a1 < next.a0 && hunk.b1 < next.b0 && joins(hunk.a1, hunk.b1)) { hunk.a1++; hunk.b1++; }
    if (last && last.a1 === hunk.a0 && last.b1 === hunk.b0) { last.a1 = hunk.a1; last.b1 = hunk.b1; } else merged.push(hunk);
  }
  return merged;
}

/** A new sentence always shares some letters with the old one. When less stayed between two changes than changed, it is one change. */
function wholeSentences(A, B, hunks) {
  const merged = [];
  const size = (from, to) => Math.max(to.a1 - from.a0, to.b1 - from.b0);
  for (const hunk of hunks) {
    const last = merged.at(-1);
    const stayed = last ? hunk.a0 - last.a1 : 0;
    const sameElement = last && !A.gap.slice(last.a1, hunk.a0 + 1).includes('\n') && !B.gap.slice(last.b1, hunk.b0 + 1).includes('\n');
    if (sameElement && stayed < size(last, last) + size(hunk, hunk)) { last.a1 = hunk.a1; last.b1 = hunk.b1; } else merged.push({ ...hunk });
  }
  return merged;
}

/** "Plan 2 … Plan" against "Plan" is the loss of "2 … Plan": say only that. */
function dropEqualWords(A, B, hunk) {
  const starts = (stream, i, end) => i >= end || stream.gap[i] !== '';
  let { a0, a1, b0, b1 } = hunk;
  for (let [a, b] = [a0, b0]; a < a1 && b < b1 && A.token[a] === B.token[b];) {
    a++; b++;
    if (starts(A, a, a1) && starts(B, b, b1)) [a0, b0] = [a, b];
  }
  for (let [a, b] = [a1, b1]; a > a0 && b > b0 && A.token[a - 1] === B.token[b - 1];) {
    a--; b--;
    if (starts(A, a, a1) && starts(B, b, b1)) [a1, b1] = [a, b];
  }
  return { a0, a1, b0, b1 };
}

/** For each letter of B, its letter in A, or -1. */
function matches(hunks, lengthB) {
  const map = new Int32Array(lengthB).fill(-1);
  let [a, b] = [0, 0];
  for (const hunk of [...hunks, { b0: lengthB }]) {
    for (; b < hunk.b0; a++, b++) map[b] = a;
    [a, b] = [hunk.a1, hunk.b1];
  }
  return map;
}

// ---------------------------------------------------------------- judge

const touches = (hunk, from, to) => hunk.b0 <= to && hunk.b1 >= from;
const near = (one, other) => Math.abs(one.x - other.x) <= SAME_PLACE && Math.abs(one.y - other.y) <= SAME_PLACE;

/** Take the pairs of equal lines out of what was lost and what was added. */
function pairLines(entries, accept, found = () => {}) {
  const added = new Map();
  for (const entry of entries) for (const line of entry.added) added.set(line.key, [...added.get(line.key) ?? [], { entry, line }]);
  for (const entry of entries) {
    entry.lost = entry.lost.filter((line) => {
      const options = added.get(line.key) ?? [];
      const index = options.findIndex((option) => accept(line, option.line));
      if (index < 0) return true;
      const [taken] = options.splice(index, 1);
      taken.entry.added = taken.entry.added.filter((other) => other !== taken.line);
      found(line, taken.line);
      return false;
    });
  }
}

/** Everything about one reading of the clone. */
function readClone(originals, unsettled, clone, { inOriginal, inClone, allowHidden }) {
  const [base] = originals;
  const diffs = originals.map((original) => diff(original, clone));
  const maps = diffs.map((hunks) => matches(hunks, clone.char.length));
  const findings = [];
  const say = (kind, a, original, cloned, place) => findings.push({
    kind, at: a, original, clone: cloned, after: before(base, a), y: Math.round(place?.y ?? 0),
    onScreen: (place?.visible ?? true),
  });
  const words = (lines) => lines.map((line) => line.text).join(' ');

  const entries = [];
  for (const hunk of diffs[0]) {
    // The original showed exactly this in another reading.
    if (diffs.some((hunks) => !hunks.some((other) => touches(other, hunk.b0, hunk.b1)))) continue;
    entries.push({
      a: hunk.a0,
      moves: unsettled.some((range) => range.a0 <= hunk.a0 && hunk.a1 <= range.a1),
      lost: linesOf(base, hunk.a0, hunk.a1),
      added: linesOf(clone, hunk.b0, hunk.b1),
    });
  }
  pairLines(entries, (one, other) => one.visible && other.visible && near(one, other));
  pairLines(entries, (one, other) => !one.visible && !other.visible && one.key.length > 1);
  pairLines(entries, (one, other) => one.visible && other.visible && one.key.length > 3,
    (one, other) => say('moved', one.from, one.text, other.text, one));
  pairLines(entries, (one, other) => one.visible !== other.visible && one.key.length > 1,
    (one, other) => say(other.visible ? 'shown' : 'hidden', one.from, one.text, other.text, one.visible ? one : other));

  for (const { a, moves, lost, added } of entries) {
    const missing = lost.filter((line) => line.visible || !inClone.has(line.key));
    const extra = added.filter((line) => line.visible || !(inOriginal.has(line.key) || allowHidden.has(line.key)));
    if (missing.length === 0 && extra.length === 0) continue;
    const place = missing[0] ?? extra[0];
    if (moves) say('unsettled', a, words(missing), words(extra), place);
    else if (missing.length === 0 && extra.every((line) => !line.visible)) say('hidden-extra', a, '', words(extra), place);
    else say(missing.length === 0 ? 'invented' : extra.length === 0 ? 'lost' : 'changed', a, words(missing), words(extra), place);
  }

  // Letters both pages have: is there a space before them where the original has one?
  let lastSpacing = -1;
  for (let b = 0; b < clone.char.length; b++) {
    const a = maps[0][b];
    const spaced = maps.map((map, i) => [originals[i], map[b], map[b - 1]]).filter(([, now, before]) => now > 0 && before === now - 1);
    if (a > 0 && clone.visible[b] && spaced.length > 0 && spaced.every(([original, i]) => original.gap[i] !== clone.gap[b] && original.gap[i] !== '\n' && clone.gap[b] !== '\n')) {
      const word = (stream, i) => {
        let [from, to] = [i - 1, i + 1];
        while (from > 0 && stream.gap[from] === '') from--;
        while (to < stream.char.length && stream.gap[to] === '') to++;
        return textOf(stream, from, to);
      };
      if (a !== lastSpacing) say('spacing', a, word(base, a), word(clone, b), { y: base.y[a], visible: true });
      lastSpacing = a;
    }
  }
  return findings;
}

const UNSETTLED = new Set(['unsettled', 'hidden-extra']);
/** What motion can explain, so one reading of the clone without it is enough: a slide that is off now and on later. */
const COMES_AND_GOES = new Set(['unsettled', 'hidden', 'shown']);

/** Where the original differs from its other readings, widened to whole elements; neighbours are one range. */
function changingLines(base, others) {
  const ranges = others.flatMap((other) => diff(base, other)).map(({ a0, a1 }) => {
    let [from, to] = [a0, a1];
    while (from > 0 && from < base.char.length && base.gap[from] !== '\n') from--;
    while (to < base.char.length && base.gap[to] !== '\n') to++;
    return { a0: from, a1: to };
  }).sort((one, other) => one.a0 - other.a0);
  const merged = [];
  for (const range of ranges) {
    if (merged.length > 0 && range.a0 <= merged.at(-1).a1) merged.at(-1).a1 = Math.max(merged.at(-1).a1, range.a1);
    else merged.push(range);
  }
  return merged;
}

/**
 * Judge every reading of the clone against every reading of the original.
 * `elsewhere` holds the readings of both pages at the other widths: hidden text
 * may belong to the phone menu that one page builds only on the phone.
 */
export function judgeText(originals, clones, { elsewhere = { originals: [], clones: [] }, allowHidden = [] } = {}) {
  const [base] = originals;
  const lines = (streams) => new Set(streams.flatMap((stream) => linesOf(stream).map((line) => line.key)));
  const context = {
    inOriginal: lines([...originals, ...elsewhere.originals]),
    inClone: lines([...clones, ...elsewhere.clones]),
    allowHidden: new Set(allowHidden.map((text) => toStream([{ text }]).char.join(''))),
  };
  const unsettled = changingLines(base, originals.slice(1));
  const readings = clones.map((clone) => readClone(originals, unsettled, clone, context));

  const unique = new Map();
  for (const finding of readings.flat()) {
    const same = (other) => other.kind === finding.kind && other.at === finding.at;
    if (COMES_AND_GOES.has(finding.kind) && !readings.every((findings) => findings.some(same))) continue;
    unique.set(COMES_AND_GOES.has(finding.kind) ? `${finding.kind} ${finding.at}` : JSON.stringify([finding.kind, finding.at, finding.original, finding.clone]), finding);
  }
  const findings = [...unique.values()].sort((one, other) => one.at - other.at);
  return {
    verdict: findings.some((finding) => !UNSETTLED.has(finding.kind)) ? 'fail' : findings.length > 0 ? 'inconclusive' : 'pass',
    findings,
    changesByItself: unsettled.map((range) => textOf(base, range.a0, range.a1)).filter(Boolean),
  };
}
