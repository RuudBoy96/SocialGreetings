import { describe, expect, it } from "vitest";

import { sampleCard } from "@/lib/samples/card";
import type { LoveThing } from "@/lib/stats/types";

import { bubbleTilt, DENSITIES, fillCollage, fitCollage, MIN_COLLAGE_SIZE, shuffle, trimCollage } from "./collage";
import { PANEL_WIDTH } from "./types";

const { stats } = await sampleCard();
const things = (count: number, text: (i: number) => string, person = (i: number) => i % 2): LoveThing[] =>
  Array.from({ length: count }, (_, i) => ({ id: `t${i}`, text: text(i), person: person(i), count: 1 }));
const densities = ["minimal", "balanced", "full"] as const;

describe("fillCollage", () => {
  it.each(densities)("fills a %s card from the sample chat, with both people equal", (density) => {
    const bubbles = fillCollage([], stats.loveThings, density);
    expect(bubbles).toHaveLength(DENSITIES[density].count);
    expect(bubbles.filter(({ person }) => person === 0)).toHaveLength(DENSITIES[density].count / 2);
    expect(fitCollage(bubbles, density).state).toBe("ok");
  });

  it("uses fewer bubbles when they are all long, and leaves the rest spare", () => {
    const bubbles = fillCollage([], things(60, () => `i love ${"a very long thing ".repeat(3)}`), "full");
    expect(bubbles.length).toBeLessThan(DENSITIES.full.count);
    expect(fitCollage(bubbles, "full").state).toBe("ok");
  });

  it("keeps chosen bubbles, and gives the next turn to whoever has fewer", () => {
    const kept = things(3, () => "mine", () => 0).map((bubble) => ({ ...bubble, id: `own-${bubble.id}` }));
    const bubbles = fillCollage(kept, things(20, (i) => `i love ${i}`), "minimal");
    expect(bubbles).toEqual(expect.arrayContaining(kept));
    expect(bubbles.filter(({ person }) => person === 0)).toHaveLength(bubbles.length / 2);
    expect(new Set(bubbles.map(({ id }) => id)).size).toBe(bubbles.length);
  });
});

describe("fitCollage", () => {
  const wide = (count: number) => things(count, () => "W".repeat(60));

  it("warns as the card fills up", () => {
    expect(fitCollage(wide(2), "balanced").state).toBe("ok");
    expect(fitCollage(wide(11), "balanced").state).toBe("crowded");
    expect(fitCollage(wide(40), "balanced")).toEqual({ size: MIN_COLLAGE_SIZE, state: "too-full" });
  });

  it("never prints below 7.5pt on a 7x5in card", () => {
    expect((MIN_COLLAGE_SIZE / PANEL_WIDTH) * 5 * 72).toBeGreaterThanOrEqual(7.5);
  });
});

describe("trimCollage", () => {
  it("drops suggestions before anything the person wrote", () => {
    const bubbles = things(32, (i) => `i love ${i}`);
    const trimmed = trimCollage(bubbles, "minimal", new Set(["t31"]));
    expect(trimmed).toHaveLength(18);
    expect(trimmed.at(-1)?.id).toBe("t31");
  });
});

describe("shuffle and tilt", () => {
  it("mixes the order, the same way each time", () => {
    const items = things(30, (i) => `i love ${i}`);
    expect(shuffle(items, 1)).toEqual(shuffle(items, 1));
    expect(shuffle(items, 1)).not.toEqual(shuffle(items, 2));
    expect(new Set(shuffle(items, 1))).toEqual(new Set(items));
  });

  it("tilts by up to 2 degrees, in both directions", () => {
    const tilts = things(200, () => "i love cats").map((bubble) => bubbleTilt(bubble, 14));
    expect(Math.max(...tilts)).toBeGreaterThan(1);
    expect(Math.min(...tilts)).toBeLessThan(-1);
    expect(tilts.every((tilt) => Math.abs(tilt) <= 2)).toBe(true);
  });
});
