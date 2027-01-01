import { describe, expect, it } from "vitest";

import { sampleCard } from "@/lib/samples/card";
import type { LoveThing } from "@/lib/stats/types";

import {
  bubbleBox,
  COLLAGE_AREA,
  COLLAGE_GAP,
  collageItems,
  rowGaps,
  DENSITIES,
  fillCollage,
  fitCollage,
  MIN_COLLAGE_SIZE,
  monthBox,
  shuffle,
  trimCollage,
} from "./collage";
import { PANEL_WIDTH } from "./types";

const { stats } = await sampleCard();
const things = (count: number, text: (i: number) => string, person = (i: number) => i % 2): LoveThing[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `t${i}`,
    text: text(i),
    person: person(i),
    count: 1,
    date: `2024-${String((i % 12) + 1).padStart(2, "0")}-08`,
  }));
const densities = ["minimal", "balanced", "full"] as const;

describe("fillCollage", () => {
  it.each(densities)("fills a %s card from the sample chat, with both people equal", (density) => {
    const bubbles = fillCollage([], stats.loveThings, density);
    expect(bubbles.length).toBeGreaterThan(12);
    expect(bubbles.length).toBeGreaterThan(DENSITIES.minimal.count - 8);
    const left = bubbles.filter(({ person }) => person === 0).length;
    expect(Math.abs(left - (bubbles.length - left))).toBeLessThanOrEqual(2);
    expect(fitCollage(bubbles, density).state).toBe("ok");
  });

  it("puts more bubbles on a fuller card", () => {
    const count = (density: (typeof densities)[number]) => fillCollage([], stats.loveThings, density).length;
    expect(count("minimal")).toBeLessThan(count("balanced"));
    expect(count("balanced")).toBeLessThan(count("full"));
  });

  it("uses fewer bubbles when they are all long, and leaves the rest spare", () => {
    const bubbles = fillCollage([], things(60, () => `i love ${"a very long thing ".repeat(3)}`), "full");
    expect(bubbles.length).toBeLessThan(40);
    expect(fitCollage(bubbles, "full").state).toBe("ok");
  });

  it("keeps chosen bubbles, and gives the next turn to whoever has fewer", () => {
    const kept = things(3, () => "mine", () => 0).map((bubble) => ({ ...bubble, id: `own-${bubble.id}` }));
    const bubbles = fillCollage(kept, things(20, (i) => `i love ${i}`), "minimal");
    expect(bubbles).toEqual(expect.arrayContaining(kept));
    const left = bubbles.filter(({ person }) => person === 0).length;
    expect(Math.abs(left - (bubbles.length - left))).toBeLessThanOrEqual(3);
    expect(new Set(bubbles.map(({ id }) => id)).size).toBe(bubbles.length);
  });
});

describe("fitCollage", () => {
  const wide = (count: number) => things(count, () => "W".repeat(60));

  it("warns as the card fills up", () => {
    expect(fitCollage(wide(2), "balanced").state).toBe("ok");
    const crowded = [4, 5, 6, 7, 8, 9, 10].find((count) => fitCollage(wide(count), "balanced").state === "crowded");
    expect(crowded).toBeDefined();
    expect(fitCollage(wide(40), "balanced")).toEqual({ size: MIN_COLLAGE_SIZE, state: "too-full" });
  });

  it("never prints below 7.5pt on a 7x5in card", () => {
    expect((MIN_COLLAGE_SIZE / PANEL_WIDTH) * 5 * 72).toBeGreaterThanOrEqual(7.5);
  });
});

describe("trimCollage", () => {
  it("drops suggestions before anything the person wrote", () => {
    const bubbles = things(40, () => "i love watching old films on rainy Sundays");
    const trimmed = trimCollage(bubbles, "minimal", new Set(["t31"]));
    expect(trimmed.length).toBeLessThan(40);
    expect(trimmed.at(-1)?.id).toBe("t31");
    expect(fitCollage(trimmed, "minimal").state).not.toBe("too-full");
  });
});

describe("shuffle", () => {
  it("mixes the order, the same way each time", () => {
    const items = things(30, (i) => `i love ${i}`);
    expect(shuffle(items, 1)).toEqual(shuffle(items, 1));
    expect(shuffle(items, 1)).not.toEqual(shuffle(items, 2));
    expect(new Set(shuffle(items, 1))).toEqual(new Set(items));
  });
});

describe("bubbleBox", () => {
  it("keeps short phrases on one line and wraps longer ones", () => {
    expect(bubbleBox({ id: "a", text: "i love cats", person: 0 }, 12).lines).toBe(1);
    expect(bubbleBox({ id: "b", text: "i love watching old films on rainy Sundays", person: 0 }, 12).lines).toBe(2);
  });

  it("lets a phrase of more than ten words use a third line", () => {
    const text = "i love making pancakes together in the kitchen while listening to our favourite playlists on lazy weekends";
    const box = bubbleBox({ id: "c", text, person: 0 }, 12);
    expect(box.lines).toBe(3);
    expect(box.width).toBeLessThanOrEqual(COLLAGE_AREA.width);
  });
});

describe("collageItems", () => {
  it("groups bubbles by month and adds at most four labels", () => {
    const bubbles = fillCollage([], stats.loveThings, "balanced");
    const items = collageItems(bubbles, fitCollage(bubbles, "balanced").size);
    const labels = items.filter((item) => item.kind === "month");
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.length).toBeLessThanOrEqual(4);
    const marks = items.flatMap((item, index) => (item.kind === "month" ? [index] : []));
    for (let i = 0; i < marks.length; i++) {
      const label = items[marks[i]!];
      const next = items[marks[i + 1]!];
      const from = label?.kind === "month" ? labelMonth(label.label) : "";
      const until = next?.kind === "month" ? labelMonth(next.label) : "9999";
      for (const item of items.slice(marks[i]! + 1, marks[i + 1] ?? items.length)) {
        if (item.kind === "bubble" && item.date) {
          expect(item.date.slice(0, 7) >= from).toBe(true);
          expect(item.date.slice(0, 7) < until).toBe(true);
        }
      }
    }
  });
});

function labelMonth(label: string): string {
  const [name, year] = label.split(" ");
  const month = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].indexOf(name ?? "") + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
}

describe("collage packing", () => {
  it("puts a later phrase on a row when the next phrase does not fit", () => {
    const bubbles = [
      { id: "a-wide", text: "i love watching old films on rainy Sundays", person: 0 },
      { id: "b-long", text: "i love crispy roast potatoes", person: 1 },
      { id: "c-short", text: "i love cats", person: 0 },
    ];
    const items = collageItems(bubbles, 12).filter((item) => item.kind === "bubble");
    expect(items.map((item) => item.id)).toEqual(["a-wide", "c-short", "b-long"]);
  });

  it("fills a gap with a later phrase from the same month group", () => {
    const bubbles = [
      { id: "jan-short", text: "i love cats", person: 0, date: "2024-01-20" },
      { id: "jan-wide", text: "I love rainy Sundays with nowhere to be", person: 1, date: "2024-01-30" },
      { id: "feb-short", text: "i love the moon tonight", person: 0, date: "2024-02-09" },
      { id: "mar", text: "i love garlic bread", person: 1, date: "2024-03-10" },
      { id: "apr", text: "i love fresh sheets", person: 0, date: "2024-04-09" },
      { id: "may", text: "i love silly hats", person: 1, date: "2024-05-09" },
      { id: "jun", text: "i love a jigsaw", person: 0, date: "2024-06-09" },
    ];
    const items = collageItems(bubbles, 12);
    const labels = items.flatMap((item, index) => (item.kind === "month" ? [index] : []));
    const firstGroup = items.slice(labels[0]! + 1, labels[1] ?? items.length);
    const ids = firstGroup.flatMap((item) => (item.kind === "bubble" ? [item.id] : []));
    expect(ids.slice(0, 2)).toEqual(["jan-short", "feb-short"]);
    const size = 12;
    const room = COLLAGE_AREA.width - bubbleBox(bubbles[0]!, size).width - COLLAGE_GAP.column - monthBox("January 2024").width - COLLAGE_GAP.column;
    expect(bubbleBox(bubbles[2]!, size).width).toBeLessThanOrEqual(room);
    expect(bubbleBox(bubbles[1]!, size).width).toBeGreaterThan(room);
  });

  it("fills a wide leftover with a later phrase that fits the row more closely", () => {
    const bubbles = fillCollage([], stats.loveThings, "balanced");
    const size = fitCollage(bubbles, "balanced").size;
    const items = collageItems(bubbles, size);
    const rows: string[][] = [];
    let used = 0;
    let row: string[] = [];
    for (const item of items) {
      const width = item.kind === "month" ? monthBox(item.label).width : bubbleBox(item, size).width;
      const label = item.kind === "month" ? item.label : item.text;
      if (used > 0 && used + COLLAGE_GAP.column + width > COLLAGE_AREA.width) {
        rows.push(row);
        used = 0;
        row = [];
      }
      used = used === 0 ? width : used + COLLAGE_GAP.column + width;
      row.push(label);
    }
    if (row.length) rows.push(row);
    const hats = rows.find((entry) => entry.some((text) => text.includes("silly hats")));
    expect(hats?.some((text) => text.includes("big candle"))).toBe(true);
    expect(COLLAGE_AREA.width - hats!.reduce((sum, text, index) => {
      const item = items.find((entry) => (entry.kind === "month" ? entry.label : entry.text) === text)!;
      const width = item.kind === "month" ? monthBox(item.label).width : bubbleBox(item, size).width;
      return sum + width + (index > 0 ? COLLAGE_GAP.column : 0);
    }, 0)).toBeLessThan(120);
  });

  it.each(densities)("keeps every %s bubble at the width of its text", (density) => {
    const bubbles = fillCollage([], stats.loveThings, density);
    const size = fitCollage(bubbles, density).size;
    const items = collageItems(bubbles, size);
    let used = 0;
    for (const item of items) {
      const width = item.kind === "month" ? monthBox(item.label).width : bubbleBox(item, size).width;
      if (item.kind === "bubble") expect(width).toBe(bubbleBox(item, size).width);
      const next = used === 0 ? width : used + COLLAGE_GAP.column + width;
      used = used > 0 && next > COLLAGE_AREA.width ? width : next;
      expect(used).toBeLessThanOrEqual(COLLAGE_AREA.width + 0.5);
    }
    expect(rowGaps(bubbles, size).every((gap) => gap >= -0.5)).toBe(true);
  });
});
