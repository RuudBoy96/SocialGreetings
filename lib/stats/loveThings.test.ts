import { describe, expect, it } from "vitest";

import { findLoveThings, MAX_THINGS } from "./loveThings";
import type { PersonText } from "./loveThings";

const find = (...texts: string[]) => findLoveThings(texts.map((text) => ({ person: 0, text }))).map(({ text }) => text);

describe("findLoveThings", () => {
  it.each([
    ["i love cats", "i love cats"],
    ["i love the moon", "i love the moon"],
    ["I love rainy Sundays.", "I love rainy Sundays"],
    ["honestly we absolutely love a charity shop!", "we absolutely love a charity shop"],
    ["i love your laugh", "i love your laugh"],
    ["i love pizza xx", "i love pizza"],
    ["i love pizzaxx", "i love pizza"],
    ["i love pizza x ❤️", "i love pizza ❤️"],
    ["i love cats 🐈 did you see that one", "i love cats 🐈"],
    ["i love the x factor", "i love the x factor"],
    ["i love cats but not yours", "i love cats"],
    ["i love cats and i love you", "i love cats"],
    ["i love cats https://example.com/cats", "i love cats"],
    ["i love watching old films", "i love watching old films"],
    ["i love going to the beach", "i love going to the beach"],
    ["i love that little cafe", "i love that little cafe"],
    ["i love the way you laugh", "i love the way you laugh"],
    ["i love *cats*", "i love cats"],
  ])("finds %j", (message, phrase) => {
    expect(find(message)).toEqual([phrase]);
  });

  it.each([
    "i love you", "I love youuu xx", "i love ya", "love ya", "i love u", "i love you too", "i love you so much", "i love you ❤️",
    "i love my life", "i'm in love with you", "i love being with you", "i love us", "i love this for us",
    "i love it", "i love it when you laugh", "i love that", "i love that you called", "i love this", "i love this so much",
    "i love them", "i love those", "i love one", "i love to dance", "i love how you smile", "i love when it rains", "i love if",
    "i love doing", "i love going", "i love going out with you", "i love being", "i love getting", "i love having", "i love making",
    "i love seeing you", "i love hearing", "i love talking to you", "i love thinking", "i love feeling", "i love knowing",
    "i love watching", "i love watching telly", "i live that", "i live it", "things i love about you",
    "i love https://example.com", "i love fucking pizza", "i love 07700 900123", "they love cats", "gloves", "hi love cats", "i love xx",
  ])("leaves out %j", (message) => {
    expect(find(message)).toEqual([]);
  });

  it("leaves out phrases too long for a bubble", () => {
    expect(find(`i love ${"really long winded ramblings ".repeat(4)}`)).toEqual([]);
  });

  it("keeps the first day a phrase was said", () => {
    const [thing] = findLoveThings([
      { person: 0, text: "i love cats", time: Date.parse("2024-06-02T10:00:00Z") },
      { person: 1, text: "I love my cats", time: Date.parse("2024-03-08T10:00:00Z") },
    ]);
    expect(thing?.date).toBe("2024-03-08");
  });

  it("counts near-duplicates once", () => {
    const messages = ["i love cats", "I love my cats!", "i LOVE the cat", "i love cats so much", "i love chocolate", "i love choclate"];
    const things = findLoveThings(messages.map((text) => ({ person: 0, text })));
    expect(things.map(({ count }) => count)).toEqual([4, 2]);
    expect(things).toHaveLength(2);
  });

  it("keeps different things that differ by one letter", () => {
    expect(find("i love chocolate cake", "i love chocolate bake", "i love series 1", "i love series 2")).toHaveLength(4);
  });

  it("puts favourites and vivid phrases first, and rambles last", () => {
    const ramble = "i love reorganising absolutely every kitchen drawer";
    expect(find(ramble, "i love bread", "i love rainy sundays ❤️", "i love tea", "i love tea", "i love tea", "i love tea")).toEqual([
      "i love rainy sundays ❤️", "i love tea", "i love bread", ramble,
    ]);
  });

  it("takes turns between two people, even when one says far more", () => {
    const things = findLoveThings([
      ...Array.from({ length: 200 }, (_, i) => ({ person: 0, text: `i love rainy place${i}` })),
      ...Array.from({ length: 12 }, (_, i) => ({ person: 1, text: `i love snack${i}` })),
    ]);
    expect(things.slice(0, 24).filter(({ person }) => person === 1)).toHaveLength(12);
    expect(things).toHaveLength(MAX_THINGS);
  });

  it("handles 100,000 messages quickly and keeps only the best", () => {
    const messages: PersonText[] = Array.from({ length: 100_000 }, (_, i) => ({ person: i % 2, text: `well i love curious thing${i} xx` }));
    const started = performance.now();
    const things = findLoveThings(messages);
    expect(performance.now() - started).toBeLessThan(5000);
    expect(things).toHaveLength(MAX_THINGS);
    expect(things.filter(({ person }) => person === 0)).toHaveLength(MAX_THINGS / 2);
    expect(new Set(things.map(({ id }) => id)).size).toBe(MAX_THINGS);
  });
});
