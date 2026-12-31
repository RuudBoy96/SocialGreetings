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

const monthKey = (bubble: CollageBubble) => bubble.date?.slice(0, 7) ?? "";

const itemWidth = (item: CollageItem, size: number) =>
  item.kind === "month" ? monthBox(item.label).width : bubbleBox(item, size).width;

/** Width of a row, including the gaps between its items. */
function rowUsed(widths: number[], reserved: number): number {
  let used = reserved;
  for (const width of widths) used = used === 0 ? width : used + COLLAGE_GAP.column + width;
  return used;
}

/**
 * Picks the bubbles for one row. The earliest bubble stays on the row, and later bubbles
 * may move up when that fills the row more cleanly. A later month joins only after every
 * earlier bubble is already placed, so the months stay in order.
 */
function pickRow(waiting: CollageBubble[], size: number, reserved: number): CollageBubble[] {
  const first = waiting[0];
  if (!first) return [];
  const widthOf = (bubble: CollageBubble) => bubbleBox(bubble, size).width;
  const month = monthKey(first);
  const pool = waiting.filter((bubble) => monthKey(bubble) === month).slice(0, 8);

  const fullest = (start: CollageBubble) => {
    let chosen = [start];
    let usedBest = rowUsed([widthOf(start)], reserved);
    let skipBest = 0;
    const others = pool.filter((bubble) => bubble.id !== start.id);
    const limit = 1 << others.length;
    for (let mask = 1; mask < limit; mask++) {
      const picked = [start];
      let skip = 0;
      for (let i = 0; i < others.length; i++) {
        if (mask & (1 << i)) picked.push(others[i]!);
        else skip += 1;
      }
      const used = rowUsed(picked.map(widthOf), reserved);
      if (used > COLLAGE_AREA.width) continue;
      const fuller = used > usedBest + 0.5;
      const same = Math.abs(used - usedBest) <= 0.5;
      if (fuller || (same && (skip < skipBest || (skip === skipBest && picked.length > chosen.length)))) {
        chosen = picked;
        usedBest = used;
        skipBest = skip;
      }
    }
    return { chosen, used: usedBest };
  };

  const starters = pool.filter((bubble) => rowUsed([widthOf(bubble)], reserved) <= COLLAGE_AREA.width);
  const opener = starters.includes(first) ? first : starters[0];
  if (!opener) return [first];
  let best = fullest(opener).chosen;
  let bestUsed = rowUsed(best.map(widthOf), reserved);
  // The earliest bubble stays first unless that leaves a wide gap and another bubble from
  // the same month fills the row much more cleanly.
  if (COLLAGE_AREA.width - bestUsed > 56) {
    for (const start of starters) {
      if (start.id === opener.id) continue;
      const candidate = fullest(start);
      if (candidate.used > bestUsed + 36) {
        best = candidate.chosen;
        bestUsed = candidate.used;
      }
    }
  }

  const chosen = new Set(best.map((bubble) => bubble.id));
  const monthLeft = waiting.some((bubble) => monthKey(bubble) === month && !chosen.has(bubble.id));
  // A wide bubble from this month is still waiting, so a later month stays behind it.
  if (!monthLeft) {
    let cursor = month;
    let open = true;
    while (open) {
      const next = waiting.find((bubble) => !chosen.has(bubble.id) && monthKey(bubble) > cursor);
      if (!next) break;
      const nextMonth = monthKey(next);
      const later = waiting.filter((bubble) => monthKey(bubble) === nextMonth).slice(0, 6);
      let added = false;
      for (const bubble of later) {
        if (chosen.has(bubble.id)) continue;
        const used = rowUsed([...best, bubble].map(widthOf), reserved);
        if (used > COLLAGE_AREA.width) continue;
        best.push(bubble);
        chosen.add(bubble.id);
        bestUsed = used;
        added = true;
      }
      const stillLeft = waiting.some((bubble) => monthKey(bubble) === nextMonth && !chosen.has(bubble.id));
      if (!added || stillLeft) open = false;
      else cursor = nextMonth;
    }
  }
  return best.sort(byDate);
}

/**
 * Packs bubbles onto the row that is already open. `open` is the width used on that row,
 * or 0 when the next bubble starts a new row.
 */
function packCluster(bubbles: CollageBubble[], size: number, open: number): { packed: CollageBubble[]; open: number } {
  const waiting = [...bubbles].sort(byDate);
  const packed: CollageBubble[] = [];
  let used = open;
  while (waiting.length > 0) {
    let reserved = used > 0 ? used : 0;
    let row = pickRow(waiting, size, reserved);
    const rowWidth = rowUsed(
      row.map((bubble) => bubbleBox(bubble, size).width),
      reserved,
    );
    // Nothing from this run fits beside what is already on the row.
    if (reserved > 0 && rowWidth > COLLAGE_AREA.width) {
      reserved = 0;
      used = 0;
      row = pickRow(waiting, size, 0);
    }
    for (const bubble of row) {
      const width = bubbleBox(bubble, size).width;
      used = used === 0 ? width : used + COLLAGE_GAP.column + width;
      packed.push(bubble);
      waiting.splice(waiting.indexOf(bubble), 1);
    }
  }
  return { packed, open: used };
}

export type CollageFlowItem = CollageItem & {
  /** Extra width this bubble may grow by, so its row reaches the right edge. */
  grow: number;
};

/**
 * The bubbles and month labels in drawing order, with the spare width each bubble may take.
 * Growth uses the same row breaks as the card, so a row can fill without wrapping early.
 */
export function collageFlow(bubbles: CollageBubble[], size: number): CollageFlowItem[] {
  const items = collageItems(bubbles, size);
  const rows: CollageItem[][] = [];
  let row: CollageItem[] = [];
  let used = 0;
  for (const item of items) {
    const width = itemWidth(item, size);
    const next = row.length === 0 ? width : used + COLLAGE_GAP.column + width;
    if (row.length > 0 && next > COLLAGE_AREA.width) {
      rows.push(row);
      row = [item];
      used = width;
    } else {
      row.push(item);
      used = next;
    }
  }
  if (row.length > 0) rows.push(row);

  const grow = new Map<string, number>();
  for (const line of rows) {
    // One-line bubbles take the spare width. A wrapped bubble grows only when the row has none,
    // so a two-line phrase can still reach the edge.
    const oneLine = line.filter((item) => item.kind === "bubble" && bubbleBox(item, size).lines === 1);
    const bubblesOnRow = oneLine.length > 0 ? oneLine : line.filter((item) => item.kind === "bubble");
    if (bubblesOnRow.length === 0) continue;
    const leftover = COLLAGE_AREA.width - rowUsed(line.map((item) => itemWidth(item, size)), 0);
    if (leftover <= 0) continue;
    const spare = Math.floor(leftover);
    const each = Math.floor(spare / bubblesOnRow.length);
    let rest = spare - each * bubblesOnRow.length;
    for (const bubble of bubblesOnRow) {
      const extra = rest > 0 ? 1 : 0;
      if (rest > 0) rest -= 1;
      grow.set(bubble.id, each + extra);
    }
  }
  return items.map((item) => ({ ...item, grow: item.kind === "bubble" ? (grow.get(item.id) ?? 0) : 0 }));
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
  return rebalanceLastRow(items, size);
}

/** Width of one laid-out row, before any bubble grows. */
function lineWidth(line: CollageItem[], size: number): number {
  return rowUsed(
    line.map((item) => itemWidth(item, size)),
    0,
  );
}

function flowRows(items: CollageItem[], size: number): CollageItem[][] {
  const rows: CollageItem[][] = [];
  let row: CollageItem[] = [];
  let used = 0;
  for (const item of items) {
    const width = itemWidth(item, size);
    const next = row.length === 0 ? width : used + COLLAGE_GAP.column + width;
    if (row.length > 0 && next > COLLAGE_AREA.width) {
      rows.push(row);
      row = [item];
      used = width;
    } else {
      row.push(item);
      used = next;
    }
  }
  if (row.length > 0) rows.push(row);
  return rows;
}

/**
 * A single short bubble on the last row would have to stretch across the card.
 * A bubble from the row above moves down when the last bubble still cannot fit
 * on that shorter row, and the two fit together beside each other.
 */
function rebalanceLastRow(items: CollageItem[], size: number): CollageItem[] {
  const rows = flowRows(items, size);
  const last = rows.at(-1);
  const previous = rows.at(-2);
  const lone = last?.length === 1 ? last[0] : undefined;
  if (!previous || !lone || lone.kind !== "bubble") return items;
  if (previous.filter((item) => item.kind === "bubble").length < 2) return items;

  for (let index = previous.length - 1; index >= 0; index--) {
    const moving = previous[index];
    if (!moving || moving.kind !== "bubble") continue;
    const kept = previous.filter((item) => item.id !== moving.id);
    if (kept.length === 0) continue;
    const room = COLLAGE_AREA.width - lineWidth(kept, size);
    // The last bubble has to stay on its own row, or it jumps back up and nothing changes.
    if (itemWidth(lone, size) + COLLAGE_GAP.column <= room) continue;
    if (lineWidth([lone, moving], size) > COLLAGE_AREA.width) continue;
    const next = items.filter((item) => item.id !== moving.id);
    const end = next.findIndex((item) => item.id === lone.id);
    next.splice(end + 1, 0, moving);
    return next;
  }
  return items;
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
  while (waiting.length > 0) {
    const order = waiting
      .map((thing, index) => ({ thing, index, have: perPerson.get(thing.person) ?? 0 }))
      .sort((a, b) => a.have - b.have || a.index - b.index);
    const choice = order.find(({ thing }) => fitsAt([...bubbles, asBubble(thing)], smallest));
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

