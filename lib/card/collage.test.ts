import { describe, expect, it } from "vitest";

import { sampleCard } from "@/lib/samples/card";
import type { LoveThing } from "@/lib/stats/types";

import {
  bubbleBox,
  COLLAGE_AREA,
  COLLAGE_GAP,
  collageFlow,
  collageItems,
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
    const months = items.flatMap((item) => (item.kind === "bubble" && item.date ? [item.date.slice(0, 7)] : []));
    expect(months).toEqual([...months].sort());
  });
});

describe("collageFlow", () => {
  it("fills the first row beside the opening month label", () => {
    const bubbles = fillCollage([], stats.loveThings, "full");
    const size = fitCollage(bubbles, "full").size;
    const flow = collageFlow(bubbles, size);
    const first = flow[0];
    const next = flow[1];
    expect(first?.kind).toBe("month");
    expect(next?.kind).toBe("bubble");
    if (first?.kind === "month" && next?.kind === "bubble") {
      const used = monthBox(first.label).width + COLLAGE_GAP.column + bubbleBox(next, size).width;
      expect(used).toBeGreaterThan(300);
      expect(next.grow).toBeLessThan(64);
    }
  });

  it.each(densities)("fills each shared %s row out to the card edge", (density) => {
    const bubbles = fillCollage([], stats.loveThings, density);
    const size = fitCollage(bubbles, density).size;
    const flow = collageFlow(bubbles, size);
    const rows: (typeof flow)[] = [];
    let row: typeof flow = [];
    let used = 0;
    for (const item of flow) {
      const width = item.kind === "month" ? monthBox(item.label).width : bubbleBox(item, size).width;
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

    const filled = rows.filter((line) => line.some((item) => item.kind === "bubble"));
    expect(filled.length).toBeGreaterThan(4);
    for (const line of filled) {
      const grown = line.reduce((sum, item, index) => {
        const width =
          item.kind === "month" ? monthBox(item.label).width : bubbleBox(item, size).width + item.grow;
        return sum + width + (index > 0 ? COLLAGE_GAP.column : 0);
      }, 0);
      expect(grown).toBeGreaterThanOrEqual(COLLAGE_AREA.width - 1);
      expect(grown).toBeLessThanOrEqual(COLLAGE_AREA.width + 0.5);
    }
    for (const line of rows) {
      const wrappedOnly = line.every((item) => item.kind === "month" || bubbleBox(item, size).lines > 1);
      if (!wrappedOnly) {
        for (const item of line) {
          if (item.kind === "bubble" && bubbleBox(item, size).lines > 1) expect(item.grow).toBe(0);
        }
      }
    }
  });
});
