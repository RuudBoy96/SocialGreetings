import { describe, expect, it } from "vitest";

import { EXTRA_STATS } from "@/lib/card/types";

import { formatPrice, priceCard } from "./pricing";

const card = { front: "love-collage" as const, inside: null, extras: [] };

describe("priceCard", () => {
  it("charges the base price for either front, with the inside left blank", () => {
    expect(priceCard(card).total).toBe(799);
    expect(priceCard({ ...card, front: "stats" }).total).toBe(799);
  });

  it("does not charge extra for each stat", () => {
    expect(priceCard({ ...card, extras: ["word-cloud", "golden-hour"] }).total).toBe(799);
  });

  it("charges once to print the inside, including with a stats front", () => {
    expect(priceCard({ ...card, inside: "stats" }).total).toBe(1048);
    expect(priceCard({ front: "stats", inside: "love-collage", extras: [] }).total).toBe(1048);
    const { lines, total } = priceCard({ front: "stats", inside: "extra-stats", extras: [...EXTRA_STATS] });
    expect(lines.map(({ id }) => id)).toEqual(["base", "inside"]);
    expect(formatPrice(total)).toBe("£10.48");
  });

  it("adds express delivery only when it is chosen", () => {
    expect(priceCard({ ...card, express: true }).total).toBe(799 + 299);
    expect(priceCard(card).total).toBe(799);
  });
});
