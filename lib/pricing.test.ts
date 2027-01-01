import { describe, expect, it } from "vitest";

import { EXTRA_STATS } from "@/lib/card/types";

import { formatPrice, priceCard } from "./pricing";

const card = { front: "love-collage", insideStatsPage: false, extras: [] } as const;

describe("priceCard", () => {
  it("charges for the stats page only with the collage front", () => {
    expect(priceCard({ ...card, extras: [] }).total).toBe(799);
    expect(priceCard({ ...card, extras: [], insideStatsPage: true }).total).toBe(1048);
    expect(priceCard({ front: "stats", extras: [], insideStatsPage: true }).total).toBe(799);
  });

  it("charges once for each extra stat", () => {
    expect(priceCard({ ...card, extras: ["word-cloud", "word-cloud", "golden-hour"] }).total).toBe(799 + 2 * 199);
  });

  it("does not charge for extra stats that the stats page leaves no room for", () => {
    const { lines, total } = priceCard({ front: "love-collage", insideStatsPage: true, extras: [...EXTRA_STATS] });
    expect(lines.map(({ id }) => id)).toEqual(["base", "insideStatsPage"]);
    expect(formatPrice(total)).toBe("£10.48");
  });

  it("adds express delivery only when it is chosen", () => {
    expect(priceCard({ ...card, extras: [], express: true }).total).toBe(799 + 299);
    expect(priceCard({ ...card, extras: [] }).total).toBe(799);
  });
});
