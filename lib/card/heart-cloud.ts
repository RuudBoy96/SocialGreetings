import { textWidth } from "./measure";

export interface CloudWord {
  word: string;
  /** The middle of the word. */
  x: number;
  y: number;
  size: number;
}

type Point = [number, number];

/** The classic heart curve, scaled to fill the given box. */
export function heartOutline(width: number, height: number, steps = 72): Point[] {
  return Array.from({ length: steps }, (_, i) => {
    const t = (i / steps) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return [((x + 16) / 32) * width, ((12 - y) / 29) * height];
  });
}

/** Where the outline crosses a horizontal line, from left to right. */
function crossings(y: number, outline: Point[]): number[] {
  const found: number[] = [];
  outline.forEach(([x1, y1], i) => {
    const [x2, y2] = outline[(i + 1) % outline.length] ?? [x1, y1];
    if (y1 > y !== y2 > y) found.push(((x2 - x1) * (y - y1)) / (y2 - y1) + x1);
  });
  return found.sort((a, b) => a - b);
}

/** Makes a test for points inside the outline. It remembers each row, as many are reused. */
export function insideTest(outline: Point[]): (x: number, y: number) => boolean {
  const rows = new Map<number, number[]>();
  return (x, y) => {
    let row = rows.get(y);
    if (!row) rows.set(y, (row = crossings(y, outline)));
    let before = 0;
    while (before < row.length && (row[before] ?? 0) <= x) before++;
    return before % 2 === 1;
  };
}

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function wordRect({ word, x, y, size }: CloudWord): Rect {
  const halfWidth = textWidth(word, size) / 2 + 1.5;
  const halfHeight = size * 0.56;
  return { left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight };
}

const overlaps = (a: Rect, b: Rect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Every position to try, from the middle of the heart outwards. */
function spotsInside(isInside: ReturnType<typeof insideTest>, width: number, height: number): Point[] {
  const spots: Point[] = [];
  for (let y = 0; y < height; y += 3) {
    for (let x = 0; x < width; x += 4) if (isInside(x, y)) spots.push([x, y]);
  }
  const distance = ([x, y]: Point) => ((x - width / 2) / 1.35) ** 2 + (y - height * 0.42) ** 2;
  return spots.sort((a, b) => distance(a) - distance(b));
}

/**
 * Packs words into a heart, biggest first, then repeats them at small sizes to fill the
 * gaps. There is no randomness, so the preview and the printed card match.
 */
export function layoutHeartCloud(
  words: { word: string; count: number }[],
  width: number,
  height: number,
): CloudWord[] {
  const isInside = insideTest(heartOutline(width, height));
  const spots = spotsInside(isInside, width, height);
  const placed: { word: CloudWord; rect: Rect }[] = [];

  const fits = (rect: Rect) => {
    if (placed.some((other) => overlaps(other.rect, rect))) return false;
    const across = [rect.left, (rect.left + rect.right) / 2, rect.right];
    return across.every((x) => isInside(x, rect.top) && isInside(x, rect.bottom));
  };
  const place = (word: string, size: number): boolean => {
    const { right, bottom } = wordRect({ word, x: 0, y: 0, size });
    for (const [x, y] of spots) {
      const rect = { left: x - right, right: x + right, top: y - bottom, bottom: y + bottom };
      if (!fits(rect)) continue;
      placed.push({ word: { word, x, y, size }, rect });
      return true;
    }
    return false;
  };

  const most = Math.max(1, ...words.map(({ count }) => count));
  const largest = height * 0.17;
  const smallest = Math.max(7.5, height * 0.042);
  for (const { word, count } of words) {
    let size = smallest + (largest - smallest) * (count / most) ** 0.8;
    while (!place(word, size) && size > smallest) size = Math.max(smallest, size * 0.82);
  }
  for (const size of [smallest * 1.35, smallest, smallest, smallest]) {
    for (const { word } of words) place(word, size);
  }
  return placed.map(({ word }) => word);
}
