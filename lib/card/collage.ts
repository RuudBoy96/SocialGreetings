import type { LoveThing } from "@/lib/stats/types";

import { splitEmoji } from "@/lib/emoji";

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
  minimal: { count: 18, largest: 18, smallest: 12 },
  balanced: { count: 24, largest: 16, smallest: 11 },
  full: { count: 32, largest: 14, smallest: 9.5 },
};

/** The smallest text we print: 7.7pt on a 7x5in card, and larger on A5. */
export const MIN_COLLAGE_SIZE = 9;

/** The space under the header and label, inside the safe zone, in panel units. */
export const COLLAGE_AREA = { width: 378, height: 468 };
/** About 4px between bubbles, across and down. */
export const COLLAGE_GAP = { row: 4, column: 4 };
export const COLLAGE_LINE_HEIGHT = 1.22;
/** Phrases shorter than this stay on one line when they fit the card. */
export const SHORT_PHRASE = 28;
/** A longer phrase wraps inside this share of the card. */
export const WRAP_SHARE = 0.62;
/** More than this many words may wrap onto a third line, in a wider bubble. */
export const LONG_WORDS = 10;
export const LONG_SHARE = 0.78;
export const MONTH_SIZE = 11;
const MAX_CLUSTERS = 4;

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const bubblePadding = (size: number) => ({ x: size * 0.72, y: size * 0.38 });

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

export const phraseLength = (text: string) => Array.from(text).length;

export const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** "2024-03-08" becomes "March 2024". */
export function monthTitle(month: string): string {
  const [year, index] = month.split("-").map(Number);
  return `${MONTHS[(index ?? 1) - 1] ?? ""} ${year}`;
}

/** The inline month pill, sized the way the card draws it. */
export function monthBox(label: string): { width: number; height: number } {
  return { width: chatTextWidth(label, MONTH_SIZE) + 20, height: MONTH_SIZE * 1.25 + 8 };
}

export interface CollageDivider {
  kind: "month";
  id: string;
  label: string;
}

export type CollageItem = CollageDivider | (CollageBubble & { kind: "bubble" });

const byDate = (a: CollageBubble, b: CollageBubble) =>
  (a.date || "9999").localeCompare(b.date || "9999") || a.id.localeCompare(b.id);

const itemWidth = (item: CollageItem, size: number) =>
  item.kind === "month" ? monthBox(item.label).width : bubbleBox(item, size).width;

const fitsRoom = (bubble: CollageBubble, size: number, room: number) => bubbleBox(bubble, size).width <= room + 0.5;
/** A leftover this wide can take a later phrase that fills the row more closely. */
const WIDE_LEFTOVER = 120;
/** The later phrase has to save at least this much room before it jumps the queue. */
const LEFTOVER_GAIN = 20;

/**
 * Picks the next phrase. Date order stays while the next phrase fits and the row stays tight.
 * A wide leftover takes the phrase that fills it most closely. When the next phrase does not
 * fit, the earliest later phrase that does takes the gap.
 */
function nextFit(
  waiting: CollageBubble[],
  size: number,
  room: number,
  starting: boolean,
  tighten: boolean,
): CollageBubble | undefined {
  const next = waiting[0];
  if (starting) return next && fitsRoom(next, size, room) ? next : (waiting.find((bubble) => fitsRoom(bubble, size, room)) ?? next);
  if (tighten && next && fitsRoom(next, size, room)) {
    const leftover = room - bubbleBox(next, size).width - COLLAGE_GAP.column;
    if (leftover < WIDE_LEFTOVER) return next;
    const tighter = waiting.filter(
      (bubble) =>
        fitsRoom(bubble, size, room) && room - bubbleBox(bubble, size).width - COLLAGE_GAP.column <= leftover - LEFTOVER_GAIN,
    );
    if (tighter.length === 0) return next;
    return tighter.reduce((best, bubble) => (bubbleBox(bubble, size).width > bubbleBox(best, size).width ? bubble : best));
  }
  return waiting.find((bubble) => fitsRoom(bubble, size, room));
}

/**
 * Packs one month group onto the row that is already open. Bubbles keep the width of their text.
 * The group can cover several months under one label. When the next phrase does not fit,
 * or would leave a wide gap, a later phrase from the same group takes the row. The next
 * group waits for its own label.
 */
function packCluster(bubbles: CollageBubble[], size: number, open: number): { packed: CollageBubble[]; open: number } {
  const waiting = [...bubbles].sort(byDate);
  const packed: CollageBubble[] = [];
  let used = open;
  let bubblesOnRow = 0;
  while (waiting.length > 0) {
    const room = used === 0 ? COLLAGE_AREA.width : COLLAGE_AREA.width - used - COLLAGE_GAP.column;
    const choice = nextFit(waiting, size, room, used === 0, bubblesOnRow > 0);
    // Nothing left in this group fits the gap, so the row ends and the next phrase starts a new one.
    if (!choice && used > 0) {
      used = 0;
      bubblesOnRow = 0;
      continue;
    }
    if (!choice) break;
    const width = bubbleBox(choice, size).width;
    used = used === 0 ? width : used + COLLAGE_GAP.column + width;
    bubblesOnRow += 1;
    packed.push(choice);
    waiting.splice(waiting.indexOf(choice), 1);
  }
  return { packed, open: used };
}

/**
 * Puts the chosen bubbles in date order and adds up to four month labels.
 * Bubbles the person wrote, which have no date, sit together at the end.
 * Inside a month, rows are packed so the card can use larger text.
 */
export function collageItems(bubbles: CollageBubble[], size = MIN_COLLAGE_SIZE): CollageItem[] {
  const dated = bubbles.filter((bubble) => bubble.date).sort(byDate);
  const undated = bubbles.filter((bubble) => !bubble.date);
  const months: { key: string; bubbles: CollageBubble[] }[] = [];
  for (const bubble of dated) {
    const key = bubble.date?.slice(0, 7) ?? "";
    const last = months.at(-1);
    if (last?.key === key) last.bubbles.push(bubble);
    else months.push({ key, bubbles: [bubble] });
  }

  const groups =
    months.length <= MAX_CLUSTERS
      ? months.map((month) => ({ start: month.key, end: month.key, months: [month] }))
      : Array.from({ length: MAX_CLUSTERS }, (_, i) => {
          const from = Math.round((i * months.length) / MAX_CLUSTERS);
          const to = Math.round(((i + 1) * months.length) / MAX_CLUSTERS);
          const slice = months.slice(from, to);
          return { start: slice[0]?.key ?? "", end: slice.at(-1)?.key ?? "", months: slice };
        });

  const items: CollageItem[] = [];
  let open = 0;
  const place = (width: number) => {
    if (open > 0 && open + COLLAGE_GAP.column + width > COLLAGE_AREA.width) open = width;
    else open = open === 0 ? width : open + COLLAGE_GAP.column + width;
  };
  for (const group of groups) {
    const label = monthTitle(group.start);
    if (group.start) {
      const width = monthBox(label).width;
      items.push({ kind: "month", id: `month-${group.start}`, label });
      place(width);
    }
    const groupBubbles = group.months.flatMap((month) => month.bubbles);
    const packed = packCluster(groupBubbles, size, open);
    for (const bubble of packed.packed) items.push({ ...bubble, kind: "bubble" });
    open = packed.open;
  }
  const packed = packCluster(undated, size, open);
  for (const bubble of packed.packed) items.push({ ...bubble, kind: "bubble" });
  return items;
}

/** Space left on each row, used when another phrase can still join that row. */
export function rowGaps(bubbles: CollageBubble[], size: number): number[] {
  const gaps: number[] = [];
  let used = 0;
  for (const item of collageItems(bubbles, size)) {
    const width = itemWidth(item, size);
    if (used > 0 && used + COLLAGE_GAP.column + width <= COLLAGE_AREA.width) used += COLLAGE_GAP.column + width;
    else {
      if (used > 0) gaps.push(COLLAGE_AREA.width - used);
      used = width;
    }
  }
  if (used > 0) gaps.push(COLLAGE_AREA.width - used);
  return gaps;
}

interface BubbleBox {
  width: number;
  height: number;
  lines: number;
}

/** How wide a wrapped bubble may be, and how many lines it may use. */
export function wrapLimit(text: string): { width: number; lines: number } {
  if (wordCount(text) > LONG_WORDS) return { width: COLLAGE_AREA.width * LONG_SHARE, lines: 3 };
  if (phraseLength(text) >= SHORT_PHRASE) return { width: COLLAGE_AREA.width * WRAP_SHARE, lines: 2 };
  return { width: COLLAGE_AREA.width, lines: 1 };
}

/** The size a bubble takes, matching the way the card draws it. */
export function bubbleBox(bubble: CollageBubble, size: number): BubbleBox {
  const padding = bubblePadding(size);
  // Emoji drawings are taller than a line of text.
  const emoji = splitEmoji(bubble.text).some((part) => part.emoji) ? size * 1.15 : 0;
  const oneLine = chatTextWidth(bubble.text, size) + padding.x * 2;
  const limit = wrapLimit(bubble.text);
  const lineHeight = (lines: number) => lines * size * COLLAGE_LINE_HEIGHT + padding.y * 2 + emoji;
  if (limit.lines === 1 || oneLine <= limit.width) {
    const width = Math.min(oneLine, COLLAGE_AREA.width);
    const lines = oneLine <= COLLAGE_AREA.width ? 1 : Math.min(2, countLines(bubble.text, size, width - padding.x * 2, chatTextWidth));
    return { width, height: lineHeight(lines), lines };
  }
  let width = Math.min(COLLAGE_AREA.width, limit.width);
  let lines = Math.max(1, countLines(bubble.text, size, width - padding.x * 2, chatTextWidth));
  while (lines > limit.lines && width < COLLAGE_AREA.width) {
    width = Math.min(COLLAGE_AREA.width, width + size * 2);
    lines = Math.max(1, countLines(bubble.text, size, width - padding.x * 2, chatTextWidth));
  }
  lines = Math.min(lines, limit.lines);
  return { width, height: lineHeight(lines), lines };
}

/** Works out how tall the rows are, in the same way the browser wraps them. */
function collageHeight(bubbles: CollageBubble[], size: number): number {
  let height = 0;
  let rowWidth = 0;
  let rowHeight = 0;
  const closeRow = () => {
    if (rowHeight === 0) return;
    height += rowHeight + (height > 0 ? COLLAGE_GAP.row : 0);
    rowWidth = 0;
    rowHeight = 0;
  };
  for (const item of collageItems(bubbles, size)) {
    const box = item.kind === "month" ? monthBox(item.label) : bubbleBox(item, size);
    if (rowWidth > 0 && rowWidth + COLLAGE_GAP.column + box.width <= COLLAGE_AREA.width) {
      rowWidth += COLLAGE_GAP.column + box.width;
      rowHeight = Math.max(rowHeight, box.height);
    } else {
      closeRow();
      rowWidth = box.width;
      rowHeight = box.height;
    }
  }
  closeRow();
  return height;
}

const fitsAt = (bubbles: CollageBubble[], size: number) => collageHeight(bubbles, size) <= COLLAGE_AREA.height;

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

const asBubble = ({ id, text, person, date }: LoveThing): CollageBubble => ({ id, text, person, date });

/**
 * Adds spare phrases until the card is nicely full. The person with fewer bubbles goes
 * next, so the card stays balanced while both have something left.
 */
export function fillCollage(
  kept: CollageBubble[],
  spares: LoveThing[],
  density: CollageDensity,
  round = 0,
): CollageBubble[] {
  const { smallest } = DENSITIES[density];
  const bubbles = [...kept];
  const used = new Set(kept.map(({ id }) => id));
  const waiting = shuffle(
    spares.filter(({ id }) => !used.has(id)),
    round,
  );
  const perPerson = new Map<number, number>();
  for (const { person } of kept) perPerson.set(person, (perPerson.get(person) ?? 0) + 1);

  // Keep adding while the next phrase still fits at this density's smallest text.
  // A phrase that fits a gap on an existing row goes in before one that would start a new row.
  while (waiting.length > 0) {
    const gaps = rowGaps(bubbles, smallest);
    const order = waiting
      .map((thing, index) => ({ thing, index, have: perPerson.get(thing.person) ?? 0 }))
      .sort((a, b) => a.have - b.have || a.index - b.index);
    const fitsGap = (thing: LoveThing) => {
      const width = bubbleBox(asBubble(thing), smallest).width;
      return gaps.some((gap) => width + COLLAGE_GAP.column <= gap + 0.5);
    };
    const choice =
      order.find(({ thing }) => fitsGap(thing) && fitsAt([...bubbles, asBubble(thing)], smallest)) ??
      order.find(({ thing }) => fitsAt([...bubbles, asBubble(thing)], smallest));
    if (!choice) break;
    waiting.splice(choice.index, 1);
    const bubble = asBubble(choice.thing);
    bubbles.push(bubble);
    perPerson.set(bubble.person, (perPerson.get(bubble.person) ?? 0) + 1);
  }
  return bubbles;
}

/** Drops the last suggestions until the density is met. Bubbles in `keep` always stay. */
export function trimCollage(bubbles: CollageBubble[], density: CollageDensity, keep: Set<string>): CollageBubble[] {
  const { smallest } = DENSITIES[density];
  const result = [...bubbles];
  while (!fitsAt(result, smallest)) {
    const index = result.findLastIndex(({ id }) => !keep.has(id));
    if (index < 0) break;
    result.splice(index, 1);
  }
  return result;
}

