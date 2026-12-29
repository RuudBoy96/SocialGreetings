import type { LoveThing } from "@/lib/stats/types";

import { chatTextWidth, countLines } from "./measure";
import type { CollageBubble, CollageDensity } from "./types";

interface DensityOptions {
  /** How many bubbles the card is filled with. */
  count: number;
  /** Bubble text is as large as it can be between these sizes, in panel units. */
  largest: number;
  smallest: number;
}

export const DENSITIES: Record<CollageDensity, DensityOptions> = {
  minimal: { count: 18, largest: 20, smallest: 13 },
  balanced: { count: 24, largest: 17, smallest: 12 },
  full: { count: 32, largest: 15, smallest: 10 },
};

/** The smallest text we print: 7.7pt on a 7x5in card, and larger on A5. */
export const MIN_COLLAGE_SIZE = 9;

/** The space under the header and label, inside the safe zone, in panel units. */
export const COLLAGE_AREA = { width: 384, height: 444 };
export const COLLAGE_GAP = { row: 7, column: 6 };
export const COLLAGE_LINE_HEIGHT = 1.3;

export const bubblePadding = (size: number) => ({ x: size * 0.66, y: size * 0.34 });

/** A number from 0 to 1 that is always the same for the same text. */
function hash(text: string): number {
  let value = 2_166_136_261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16_777_619);
  value = Math.imul(value ^ (value >>> 15), 2_246_822_507);
  return ((value ^ (value >>> 13)) >>> 0) / 4_294_967_296;
}

/** Mixes the order. The same round always gives the same order. */
export function shuffle<T extends { id: string }>(items: T[], round: number): T[] {
  return [...items].sort((a, b) => hash(`${round}:${a.id}`) - hash(`${round}:${b.id}`));
}

/** The width of a bubble on one line, or null if its text is too long for one. */
function bubbleWidth(text: string, size: number): number | null {
  const width = chatTextWidth(text, size) + bubblePadding(size).x * 2;
  return width <= COLLAGE_AREA.width ? width : null;
}

/** Works out how tall the rows are, in the same way the browser wraps them. */
function collageHeight(texts: string[], size: number): number {
  const padding = bubblePadding(size);
  const widest = COLLAGE_AREA.width - padding.x * 2;
  let height = 0;
  let rowWidth = 0;
  let rowHeight = 0;
  for (const text of texts) {
    const oneLine = bubbleWidth(text, size);
    const width = oneLine ?? COLLAGE_AREA.width;
    const lines = oneLine === null ? Math.max(2, countLines(text, size, widest, chatTextWidth)) : 1;
    const bubbleHeight = lines * size * COLLAGE_LINE_HEIGHT + padding.y * 2;
    if (rowWidth > 0 && rowWidth + COLLAGE_GAP.column + width <= COLLAGE_AREA.width) {
      rowWidth += COLLAGE_GAP.column + width;
      rowHeight = Math.max(rowHeight, bubbleHeight);
    } else {
      height += rowHeight + (rowHeight > 0 ? COLLAGE_GAP.row : 0);
      rowWidth = width;
      rowHeight = bubbleHeight;
    }
  }
  return height + rowHeight;
}

const fitsAt = (bubbles: CollageBubble[], size: number) =>
  collageHeight(bubbles.map(({ text }) => text), size) <= COLLAGE_AREA.height;

/**
 * Orders bubbles so that each row is well filled, with both people and different lengths
 * mixed together. The same round always gives the same order.
 */
function packRows(bubbles: CollageBubble[], size: number, round: number): CollageBubble[] {
  const waiting = shuffle(bubbles, round);
  const rows: CollageBubble[][] = [];
  while (waiting.length > 0) {
    const row: CollageBubble[] = [];
    let space = COLLAGE_AREA.width;
    let index = 0;
    while (index >= 0) {
      const [next] = waiting.splice(index, 1);
      if (!next) break;
      row.push(next);
      space -= (bubbleWidth(next.text, size) ?? COLLAGE_AREA.width) + COLLAGE_GAP.column;
      index = -1;
      let best = 0;
      waiting.forEach(({ text }, i) => {
        const width = bubbleWidth(text, size) ?? COLLAGE_AREA.width;
        if (width <= space && width > best) [index, best] = [i, width];
      });
    }
    rows.push(shuffle(row, round));
  }
  return rows.flat();
}

/** Finds the order that allows the largest text. */
function arrange(bubbles: CollageBubble[], density: CollageDensity, round: number): CollageBubble[] {
  for (let size = DENSITIES[density].largest; size > MIN_COLLAGE_SIZE; size -= 0.5) {
    const packed = packRows(bubbles, size, round);
    if (fitsAt(packed, size)) return packed;
  }
  return packRows(bubbles, MIN_COLLAGE_SIZE, round);
}

export interface CollageFit {
  size: number;
  /** "crowded" still prints, in smaller text. "too-full" would run past the safe zone. */
  state: "ok" | "crowded" | "too-full";
}

export function fitCollage(bubbles: CollageBubble[], density: CollageDensity): CollageFit {
  const { largest, smallest } = DENSITIES[density];
  for (let size = largest; size >= MIN_COLLAGE_SIZE; size -= 0.5) {
    if (fitsAt(bubbles, size)) return { size, state: size >= smallest ? "ok" : "crowded" };
  }
  return { size: MIN_COLLAGE_SIZE, state: "too-full" };
}

/**
 * Adds spare phrases until the card is nicely full, then arranges them all. The person with
 * fewer bubbles goes next, so the card stays balanced while both have something left.
 */
export function fillCollage(
  kept: CollageBubble[],
  spares: LoveThing[],
  density: CollageDensity,
  round = 0,
): CollageBubble[] {
  const { count, smallest } = DENSITIES[density];
  const bubbles = [...kept];
  const used = new Set(kept.map(({ id }) => id));
  const waiting = spares.filter(({ id }) => !used.has(id));
  const perPerson = new Map<number, number>();
  for (const { person } of kept) perPerson.set(person, (perPerson.get(person) ?? 0) + 1);

  while (bubbles.length < count && waiting.length > 0) {
    const fewest = Math.min(...waiting.map(({ person }) => perPerson.get(person) ?? 0));
    const index = waiting.findIndex(({ person }) => (perPerson.get(person) ?? 0) === fewest);
    const [next] = waiting.splice(index, 1);
    if (!next) break;
    const { id, text, person } = next;
    const bubble = { id, text, person };
    if (!fitsAt(packRows([...bubbles, bubble], smallest, round), smallest)) continue;
    bubbles.push(bubble);
    perPerson.set(person, (perPerson.get(person) ?? 0) + 1);
  }
  return bubbles.length > kept.length || round > 0 ? arrange(bubbles, density, round) : kept;
}

/** Drops the last suggestions until the density is met. Bubbles in `keep` always stay. */
export function trimCollage(bubbles: CollageBubble[], density: CollageDensity, keep: Set<string>): CollageBubble[] {
  const { count, smallest } = DENSITIES[density];
  const result = [...bubbles];
  while (result.length > count || !fitsAt(result, smallest)) {
    const index = result.findLastIndex(({ id }) => !keep.has(id));
    if (index < 0) break;
    result.splice(index, 1);
  }
  return result;
}

/** A slight tilt of up to 2 degrees. Long bubbles tilt less, so they do not touch their neighbours. */
export function bubbleTilt({ id, text }: CollageBubble, size: number): number {
  const width = bubbleWidth(text, size) ?? COLLAGE_AREA.width;
  const most = Math.min(2, (COLLAGE_GAP.row / width) * (180 / Math.PI) * 0.8);
  return Number(((hash(id) * 2 - 1) * most).toFixed(2));
}
