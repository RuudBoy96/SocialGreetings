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
export const COLLAGE_AREA = { width: 378, height: 450 };
export const COLLAGE_GAP = { row: 6, column: 6 };
export const COLLAGE_LINE_HEIGHT = 1.3;
/** Phrases shorter than this stay on one line when they fit. */
export const SHORT_PHRASE = 22;
/** A longer phrase wraps inside this share of the card. */
export const WRAP_SHARE = 0.58;
export const DIVIDER_HEIGHT = 24;
export const STAMP_HEIGHT = 12;
const MAX_CLUSTERS = 4;

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const bubblePadding = (size: number) => ({ x: size * 0.62, y: size * 0.3 });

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

export const wrapsEarly = (text: string) => phraseLength(text) >= SHORT_PHRASE;

/** "2024-03-08" becomes "March 2024". */
export function monthTitle(month: string): string {
  const [year, index] = month.split("-").map(Number);
  return `${MONTHS[(index ?? 1) - 1] ?? ""} ${year}`;
}

/** "2024-03-08" becomes "Mar '24". */
export function stampLabel(date: string): string {
  const [year = "", month = ""] = date.split("-");
  return `${SHORT_MONTHS[Number(month) - 1] ?? ""} '${year.slice(2)}`;
}

export interface CollageDivider {
  kind: "month";
  id: string;
  label: string;
}

export type CollageItem = CollageDivider | (CollageBubble & { kind: "bubble" });

const byDate = (a: CollageBubble, b: CollageBubble) =>
  (a.date || "9999").localeCompare(b.date || "9999") || a.id.localeCompare(b.id);

/** Packs one month so each row is well filled, without leaving that month. */
function packCluster(bubbles: CollageBubble[], size: number): CollageBubble[] {
  const waiting = [...bubbles].sort(byDate);
  const packed: CollageBubble[] = [];
  while (waiting.length > 0) {
    let space = COLLAGE_AREA.width;
    let index = 0;
    while (index >= 0) {
      const [next] = waiting.splice(index, 1);
      if (!next) break;
      packed.push(next);
      space -= bubbleBox(next, size).width + COLLAGE_GAP.column;
      index = -1;
      let best = 0;
      waiting.forEach((bubble, i) => {
        const width = bubbleBox(bubble, size).width;
        if (width <= space && width > best) [index, best] = [i, width];
      });
    }
  }
  return packed;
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
  for (const group of groups) {
    const label = monthTitle(group.start);
    if (group.start) items.push({ kind: "month", id: `month-${group.start}`, label });
    for (const month of group.months) {
      for (const bubble of packCluster(month.bubbles, size)) items.push({ ...bubble, kind: "bubble" });
    }
  }
  for (const bubble of packCluster(undated, size)) items.push({ ...bubble, kind: "bubble" });
  return items;
}

interface BubbleBox {
  width: number;
  height: number;
  lines: number;
}

/** The size a bubble takes, matching the way the card draws it. */
export function bubbleBox(bubble: CollageBubble, size: number): BubbleBox {
  const padding = bubblePadding(size);
  const stamp = showsStamp(bubble, size) ? STAMP_HEIGHT : 0;
  // Emoji drawings are taller than a line of text.
  const emoji = splitEmoji(bubble.text).some((part) => part.emoji) ? size * 1.15 : 0;
  const oneLine = chatTextWidth(bubble.text, size) + padding.x * 2;
  const limit = wrapsEarly(bubble.text) ? COLLAGE_AREA.width * WRAP_SHARE : COLLAGE_AREA.width;
  if (oneLine <= limit) {
    return { width: oneLine, height: size * COLLAGE_LINE_HEIGHT + padding.y * 2 + stamp + emoji, lines: 1 };
  }
  const width = Math.min(COLLAGE_AREA.width, limit);
  const lines = Math.max(1, countLines(bubble.text, size, width - padding.x * 2, chatTextWidth));
  return {
    width,
    height: lines * size * COLLAGE_LINE_HEIGHT + padding.y * 2 + stamp + emoji,
    lines,
  };
}

/** About one bubble in four, preferring ones that wrap so the stamp has room. */
export function showsStamp(bubble: CollageBubble, size: number): boolean {
  if (!bubble.date) return false;
  const padding = bubblePadding(size);
  const oneLine = chatTextWidth(bubble.text, size) + padding.x * 2;
  const limit = wrapsEarly(bubble.text) ? COLLAGE_AREA.width * WRAP_SHARE : COLLAGE_AREA.width;
  const wrapped = oneLine > limit;
  return hash(`stamp:${bubble.id}`) < (wrapped ? 0.72 : 0.28);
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
    if (item.kind === "month") {
      closeRow();
      height += DIVIDER_HEIGHT + (height > 0 ? COLLAGE_GAP.row : 0);
      continue;
    }
    const box = bubbleBox(item, size);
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
  const { count, smallest } = DENSITIES[density];
  const bubbles = [...kept];
  const used = new Set(kept.map(({ id }) => id));
  const waiting = shuffle(
    spares.filter(({ id }) => !used.has(id)),
    round,
  );
  const perPerson = new Map<number, number>();
  for (const { person } of kept) perPerson.set(person, (perPerson.get(person) ?? 0) + 1);

  while (bubbles.length < count && waiting.length > 0) {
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
  const { count, smallest } = DENSITIES[density];
  const result = [...bubbles];
  while (result.length > count || !fitsAt(result, smallest)) {
    const index = result.findLastIndex(({ id }) => !keep.has(id));
    if (index < 0) break;
    result.splice(index, 1);
  }
  return result;
}

/** A slight tilt of up to 1.5 degrees. Long bubbles tilt less, so they do not touch their neighbours. */
export function bubbleTilt({ id, text }: CollageBubble, size: number): number {
  const width = bubbleBox({ id, text, person: 0 }, size).width;
  const most = Math.min(1.5, (COLLAGE_GAP.row / width) * (180 / Math.PI) * 0.7);
  return Number(((hash(id) * 2 - 1) * most).toFixed(2));
}

/** Received bubbles sit a little to the left, sent ones a little to the right. */
export function bubbleNudge(received: boolean): number {
  return received ? -2 : 2;
}
