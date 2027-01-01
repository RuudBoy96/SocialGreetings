import { describe, expect, it } from "vitest";

import type { ChatSummary } from "@/lib/chat/protocol";

import { defaultSides, peopleFromSides, splitList } from "./setup";

const chat = (names: string[]): ChatSummary => ({
  id: "chat",
  title: names[1] ?? "",
  platform: "whatsapp",
  messageCount: names.length,
  firstDate: "2024-01-15",
  lastDate: "2024-02-15",
  senders: names.map((name, index) => ({ name, messages: names.length - index })),
  needsPeople: names.length > 2,
  suggestedPeople: names.slice(0, 2).map((name) => ({ name, aliases: [name] })),
});

describe("studio setup", () => {
  it("splits exclusions and drops repeats", () => {
    expect(splitList("love you, gloves\nlove you\n")).toEqual(["love you", "gloves"]);
  });

  it("puts the two busiest people on the card and leaves the rest out", () => {
    const summary = chat(["Ann", "Bob", "Cat"]);
    expect(defaultSides(summary)).toEqual({ Ann: 0, Bob: 1, Cat: "out" });
    expect(peopleFromSides(["Ann", "Bob", "Cat"], defaultSides(summary), ["Ann", "Bob"])).toEqual([
      { name: "Ann", aliases: ["Ann"] },
      { name: "Bob", aliases: ["Bob"] },
    ]);
  });

  it("merges two names into one person", () => {
    expect(
      peopleFromSides(["Ann", "Annie", "Bob"], { Ann: 0, Annie: 0, Bob: 1 }, ["Ann", "Bob"]),
    ).toEqual([
      { name: "Ann", aliases: ["Ann", "Annie"] },
      { name: "Bob", aliases: ["Bob"] },
    ]);
  });

  it("refuses a card with only one person", () => {
    expect(peopleFromSides(["Ann", "Bob"], { Ann: 0, Bob: 0 }, ["Ann", "Bob"])).toBeNull();
  });
});
