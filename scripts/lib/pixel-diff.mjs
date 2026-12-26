/**
 * pixel-diff.mjs — the arithmetic behind `npm run compare`. No browser, no files.
 *
 * An image is { width, height, data } with data = RGB, 3 bytes per pixel.
 *
 * The idea: photograph the original more than once. Whatever changes between
 * those photographs changes on its own (a carousel, a clock, a video), so the
 * clone is only charged for differences LARGER than that. Three rules keep the
 * allowance from becoming an amnesty:
 *
 *   - the allowance is an amount, not an on/off mask: a region that flickers by
 *     20 levels still fails a clone that is off by 200;
 *   - a real error is in every photograph of the clone. So away from the noise
 *     the clone is judged by its best photograph, and right next to the noise,
 *     where a float goes a little further than it was photographed, a difference
 *     must sit in the same place in all of them;
 *   - regions that change too much to be judged are counted and listed as
 *     "blind", so the caller can refuse to call the page a match.
 */

export const DEFAULTS = {
  /** Largest per-channel difference (0-255) that still counts as the same colour. */
  threshold: 8,
  /** Page is judged in square cells, so one small error is not diluted by a long page. */
  cell: 16,
  /** A cell fails when this many of its pixels are beyond the allowance. */
  minPixels: 8,
  /** Noise spreads this many pixels around where it was seen. */
  spread: 8,
  /** "Right next to the noise" means within this many cells of it. */
  reach: 3,
  /** From this much noise on, a pixel cannot be judged at all. */
  blindFrom: 64,
  /** Above this blind share of the page, the result is "inconclusive", never a pass. */
  maxBlind: 0.25,
};

/** Biggest per-channel difference per pixel. A pixel only one image has counts as 255. */
export function delta(a, b) {
  if (a.width !== b.width) throw new Error(`image widths differ: ${a.width} and ${b.width}`);
  const { width } = a;
  const height = Math.max(a.height, b.height);
  const shared = width * Math.min(a.height, b.height);
  const out = new Uint8Array(width * height).fill(255, shared);
  for (let p = 0, i = 0; p < shared; p++, i += 3) {
    out[p] = Math.max(
      Math.abs(a.data[i] - b.data[i]),
      Math.abs(a.data[i + 1] - b.data[i + 1]),
      Math.abs(a.data[i + 2] - b.data[i + 2]),
    );
  }
  return { width, height, data: out };
}

/** Spread each value to its neighbours (square max filter, two 1-D passes). */
function dilate({ width, height, data }, radius) {
  if (radius === 0) return { width, height, data };
  const pass = (source, lines, length, lineStep, step) => {
    const out = new Uint8Array(source.length);
    for (let line = 0; line < lines; line++) {
      const base = line * lineStep;
      for (let i = 0; i < length; i++) {
        const value = source[base + i * step];
        if (value === 0) continue;
        const end = Math.min(length - 1, i + radius);
        for (let j = Math.max(0, i - radius); j <= end; j++) {
          const at = base + j * step;
          if (out[at] < value) out[at] = value;
        }
      }
    }
    return out;
  };
  const rows = pass(data, height, width, width, 1);
  return { width, height, data: pass(rows, width, height, 1, width) };
}

/** How much the original changes by itself, per pixel, over every pair of photographs. */
export function measureNoise(originals, { threshold = DEFAULTS.threshold, spread = DEFAULTS.spread } = {}) {
  if (originals.length < 2) throw new Error('noise needs at least two photographs of the original');
  const width = originals[0].width;
  const height = Math.max(...originals.map((image) => image.height));
  const raw = new Uint8Array(width * height);
  for (let i = 0; i < originals.length; i++) {
    for (let j = i + 1; j < originals.length; j++) {
      const { data } = delta(originals[i], originals[j]);
      for (let p = 0; p < data.length; p++) if (data[p] > raw[p]) raw[p] = data[p];
    }
  }
  let changed = 0;
  for (let p = 0; p < raw.length; p++) {
    if (raw[p] > threshold) changed++;
    else raw[p] = 0; // below the threshold it is already forgiven once
  }
  const { data } = dilate({ width, height, data: raw }, spread);
  return { width, height, data, changedShare: changed / raw.length };
}

/** Group marked cells that touch (or nearly touch) into page-coordinate boxes. */
function boxesOf(marked, columns, rows, cell, width, height) {
  const seen = new Uint8Array(marked.length);
  const boxes = [];
  for (let start = 0; start < marked.length; start++) {
    if (!marked[start] || seen[start]) continue;
    let [x0, y0, x1, y1, cells] = [columns, rows, 0, 0, 0];
    const queue = [start];
    seen[start] = 1;
    while (queue.length > 0) {
      const at = queue.pop();
      const cx = at % columns;
      const cy = (at - cx) / columns;
      cells++;
      x0 = Math.min(x0, cx); x1 = Math.max(x1, cx);
      y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
      for (let ny = Math.max(0, cy - 2); ny <= Math.min(rows - 1, cy + 2); ny++) {
        for (let nx = Math.max(0, cx - 2); nx <= Math.min(columns - 1, cx + 2); nx++) {
          const next = ny * columns + nx;
          if (marked[next] && !seen[next]) { seen[next] = 1; queue.push(next); }
        }
      }
    }
    const x = x0 * cell;
    const y = y0 * cell;
    boxes.push({
      x, y, cells,
      width: Math.min(width, (x1 + 1) * cell) - x,
      height: Math.min(height, (y1 + 1) * cell) - y,
    });
  }
  return boxes.sort((a, b) => b.cells - a.cells);
}

/** Pixels of one photograph of the clone that are beyond the allowance, and their count per cell. */
function excess(originals, clone, noise, { width, height, columns, rows, cell, threshold }) {
  const total = width * height;
  // Closest photograph wins: the clone may have been caught in any one state.
  const closest = new Uint8Array(total).fill(255);
  for (const original of originals) {
    const { data } = delta(original, clone);
    for (let p = 0; p < data.length; p++) if (data[p] < closest[p]) closest[p] = data[p];
  }
  // Rows that neither this photograph nor any original has are not a difference.
  const end = width * Math.max(clone.height, ...originals.map((image) => image.height));
  const pixels = new Uint8Array(total);
  const counts = new Uint16Array(columns * rows);
  for (let p = 0; p < end; p++) {
    if (closest[p] <= threshold + (noise.data[p] ?? 0)) continue;
    const x = p % width;
    pixels[p] = 1;
    counts[Math.floor((p - x) / width / cell) * columns + Math.floor(x / cell)]++;
  }
  return { pixels, counts };
}

/**
 * Judge N photographs of a clone against N photographs of the original.
 * verdict: "fail" (something differs beyond the noise), "inconclusive" (nothing
 * does, but too much of the page could not be judged) or "pass".
 */
export function judge(originals, clones, options = {}) {
  if (clones.length === 0) throw new Error('nothing to judge: no photograph of the clone');
  const settings = { ...DEFAULTS, ...options };
  const { cell, minPixels, blindFrom, maxBlind, reach } = settings;
  const noise = measureNoise(originals, settings);
  const { width } = noise;
  const height = Math.max(noise.height, ...clones.map((clone) => clone.height));
  const total = width * height;
  const columns = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);

  const blindCounts = new Uint16Array(columns * rows);
  const nearNoise = new Uint8Array(columns * rows);
  let blindPixels = 0;
  for (let p = 0; p < noise.data.length; p++) {
    if (noise.data[p] === 0) continue;
    const x = p % width;
    const at = Math.floor((p - x) / width / cell) * columns + Math.floor(x / cell);
    nearNoise[at] = 1;
    if (noise.data[p] >= blindFrom) { blindPixels++; blindCounts[at]++; }
  }
  const excusable = dilate({ width: columns, height: rows, data: nearNoise }, reach).data;

  const photographs = clones.map((clone) => excess(originals, clone, noise, { ...settings, width, height, columns, rows }));
  const away = ({ counts }) => counts.reduce((sum, count, at) => sum + (!excusable[at] && count >= minPixels ? 1 : 0), 0);
  const best = photographs.reduce((a, b) => (away(b) < away(a) ? b : a));
  const failingCells = new Uint8Array(columns * rows);
  for (let at = 0; at < failingCells.length; at++) {
    const judged = excusable[at] ? photographs : [best];
    failingCells[at] = judged.every(({ counts }) => counts[at] >= minPixels) ? 1 : 0;
  }
  const failing = new Uint8Array(total);
  let failingPixels = 0;
  for (let p = 0; p < total; p++) {
    const x = p % width;
    if (!failingCells[Math.floor((p - x) / width / cell) * columns + Math.floor(x / cell)]) continue;
    if (photographs.some(({ pixels }) => pixels[p])) { failing[p] = 1; failingPixels++; }
  }
  const blindCells = blindCounts.map((count) => (count > 0 ? 1 : 0));
  const cells = failingCells.reduce((sum, value) => sum + value, 0);
  const blindShare = blindPixels / total;

  return {
    verdict: cells > 0 ? 'fail' : blindShare > maxBlind ? 'inconclusive' : 'pass',
    width,
    height,
    failingCells: cells,
    failingPixels,
    failingBoxes: boxesOf(failingCells, columns, rows, cell, width, height),
    noiseShare: noise.changedShare,
    blindShare,
    blindBoxes: boxesOf(blindCells, columns, rows, cell, width, height),
    failing,
    noise: noise.data,
    settings,
  };
}

/** The clone in faded grey, failures in red, unjudged areas in blue. */
export function heatmap(clone, result) {
  const { width, height, failing, noise, settings } = result;
  const data = Buffer.alloc(width * height * 3, 255);
  for (let p = 0, i = 0; p < width * height; p++, i += 3) {
    let grey = 235;
    if (p < clone.width * clone.height) {
      const luma = 0.299 * clone.data[i] + 0.587 * clone.data[i + 1] + 0.114 * clone.data[i + 2];
      grey = 190 + Math.round(luma / 4);
    }
    const colour = failing[p] ? [220, 0, 30] : (noise[p] ?? 0) >= settings.blindFrom ? [grey - 90, grey - 60, 250] : [grey, grey, grey];
    data.set(colour, i);
  }
  for (const box of result.failingBoxes) {
    const right = box.x + box.width - 1;
    const bottom = box.y + box.height - 1;
    const paint = (x, y) => data.set([220, 0, 30], (y * width + x) * 3);
    for (let x = box.x; x <= right; x++) { paint(x, box.y); paint(x, bottom); }
    for (let y = box.y; y <= bottom; y++) { paint(box.x, y); paint(right, y); }
  }
  return { width, height, data };
}

/** Two images next to each other on a grey background. */
export function sideBySide(left, right, gap = 24) {
  const width = left.width + gap + right.width;
  const height = Math.max(left.height, right.height);
  const data = Buffer.alloc(width * height * 3, 128);
  for (const [image, offset] of [[left, 0], [right, left.width + gap]]) {
    for (let y = 0; y < image.height; y++) {
      const from = y * image.width * 3;
      data.set(image.data.subarray(from, from + image.width * 3), (y * width + offset) * 3);
    }
  }
  return { width, height, data };
}
