import { describe, expect, it } from "vitest";

import type { Message } from "@/lib/parser/types";

import { analyse } from ".";
import { countILoveYou, countKisses, countLove, petNameMatcher } from "./match";
import type { AnalysisOptions } from "./types";

const people = ["Ann", "Bob"].map((name) => ({ name, aliases: [name] }));
const say = (time: string, sender: string, text: string): Message => ({
  timestamp: Date.parse(`${time}Z`), sender, text, platform: "whatsapp",
});
function run(messages: Message[], options: Partial<AnalysisOptions> = {}) {
  const stats = analyse(messages, { people, ...options });
  if (!stats) throw new Error("no stats");
  return stats;
}

describe("love", () => {
  it.each([
    ["Love love LOVE", 3], ["love! ❤️love", 2],
    ["gloves clover lovely loved glove beloved", 0], ["élove", 0],
  ])("counts %j as %i", (text, expected) => expect(countLove(text)).toBe(expected));
});

describe("I love you", () => {
  it.each([
    ["I love you", 1], ["i really love u so much", 1], ["I LOVE YOUUU", 1], ["I'll always love you", 1],
    ["love you x", 1], ["Night babe, love you", 1], ["goodnight love you", 1], ["❤️ love ya", 1],
    ["ily", 1], ["ilysm ily", 2], ["I love you. I love you!", 2], ["Night\nlove you", 1],
    ["I love your hair", 0], ["they love you", 0], ["I'd love you to come", 0], ["would love you there", 0],
    ["I love you're home", 0], ["I love it", 0], ["family lily", 0],
  ])("counts %j as %i", (text, expected) => expect(countILoveYou(text)).toBe(expected));
});

describe("kisses", () => {
  it.each([
    ["night x", 1], ["night xx", 2], ["nightxx", 2], ["XXX", 3], ["xoxo", 2], ["x x x", 3], ["x.", 1],
    ["see you at 8 x", 1], ["love you x😘x", 2],
    ["next", 0], ["gloves", 0], ["x-ray", 0], ["2 x 4", 0], ["4x4", 0], ["x2", 0], ["xD", 0], ["Xbox exxon", 0],
    ["taxi relax fox", 0], ["@x", 0], ["XXL", 0], ["x's", 0],
  ])("counts %j as %i", (text, expected) => expect(countKisses(text)).toBe(expected));
});

describe("pet names", () => {
  it.each([
    ["babe", "Babe! babeee babes", 2], ["cutie", "hey cutie", 1], ["baby", "the baby slept, baby", 1],
    ["baby", "my baby", 1], ["my love", "night my  love", 1], ["hun", "hungry hunt", 0],
    ["c++", "c++ and c", 1], ["ángel", "mi Ángel", 1],
  ])("counts %s in %j as %i", (name, text, expected) => expect(petNameMatcher(name).count(text)).toBe(expected));

  const chat = [say("2024-01-10T10:00", "Ann", "hi babe"), say("2024-03-10T10:00", "Bob", "hey smoosh babe honey")];

  it("follows added and removed names, by person and month", () => {
    const { petNames } = run(chat, { addPetNames: ["Smoosh "], removePetNames: ["honey"] });
    expect(petNames.periods).toEqual(["2024-01", "2024-02", "2024-03"]);
    expect(petNames.names).toEqual([
      { name: "babe", total: 2, perPerson: [1, 1], counts: [1, 0, 1] },
      { name: "smoosh", total: 1, perPerson: [0, 1], counts: [0, 0, 1] },
    ]);
  });

  it("uses quarters and years for longer chats", () => {
    expect(run([...chat, say("2025-05-01T10:00", "Ann", "x")]).petNames.periods).toEqual([
      "2024-Q1", "2024-Q2", "2024-Q3", "2024-Q4", "2025-Q1", "2025-Q2",
    ]);
    expect(run([...chat, say("2027-05-01T10:00", "Ann", "x")]).petNames.periods).toEqual(["2024", "2025", "2026", "2027"]);
  });
});

describe("analyse", () => {
  it("covers the 12 months up to the last message", () => {
    const { loveByMonth } = run([
      say("2023-01-31T10:00", "Ann", "love"), say("2023-02-01T00:00", "Ann", "love"),
      say("2024-01-31T23:59", "Bob", "love love"), say("2023-06-01T10:00", "Bob", "hi"),
    ].sort((a, b) => a.timestamp - b.timestamp));
    expect(loveByMonth).toHaveLength(12);
    expect(loveByMonth[0]).toEqual({ month: "2023-02", count: 1, messages: 1 });
    expect(loveByMonth[4]).toEqual({ month: "2023-06", count: 0, messages: 1 });
    expect(loveByMonth[11]).toEqual({ month: "2024-01", count: 2, messages: 1 });
  });

  it("splits totals and averages by sender", () => {
    const stats = run([say("2024-01-01T10:00", "Ann", "I love you xx"), say("2024-01-01T10:01", "Ann", "ok"), say("2024-01-01T10:02", "Bob", "x")]);
    expect(stats.iLoveYou).toEqual({ total: 1, perPerson: [1, 0] });
    expect(stats.kisses).toEqual({ total: 3, perPerson: [2, 1], averagePerMessage: [1, 1] });
  });

  it("merges names and leaves out other people", () => {
    const stats = run(
      [say("2024-01-01T10:00", "Ann", "a"), say("2024-01-01T10:01", "Annie", "b"), say("2024-01-01T10:02", "Cat", "c"), say("2024-01-01T10:03", "Bob", "d")],
      { people: [{ name: "Ann", aliases: ["Ann", "Annie"] }, { name: "Bob", aliases: ["Bob"] }] },
    );
    expect(stats.messages).toEqual({ total: 3, perPerson: [2, 1] });
  });

  it("leaves out excluded words and dates from every stat", () => {
    const messages = [
      say("2024-01-01T10:00", "Ann", "I love you Dave x"), say("2024-01-02T10:00", "Ann", "love x"),
      say("2024-01-03T23:59", "Bob", "love x"), say("2024-01-04T00:00", "Bob", "love davenport x"),
    ];
    const stats = run(messages, { excludeWords: ["dave", " "], excludeDates: [{ from: "2024-01-03", to: "2024-01-02" }] });
    expect(stats.messages.total).toBe(1);
    expect(stats.kisses.total).toBe(1);
    expect(stats.iLoveYou.total).toBe(0);
    expect(analyse(messages, { people, excludeDates: [{ from: "2024-01-01", to: "2024-12-31" }] })).toBeNull();
  });

  it("finds the longest run of days with love", () => {
    const days = ["2024-02-27", "2024-02-28", "2024-02-29", "2024-03-01", "2024-03-05", "2024-03-06"];
    expect(run(days.map((d) => say(`${d}T10:00`, "Ann", "love"))).loveStreak).toEqual({ days: 4, from: "2024-02-27", to: "2024-03-01" });
  });

  it("counts a pet name with no “love” towards the streak", () => {
    const stats = run([
      say("2024-02-01T10:00", "Ann", "night babe"),
      say("2024-02-02T10:00", "Bob", "night babe"),
      say("2024-02-04T10:00", "Ann", "hello"),
    ]);
    expect(stats.loveStreak).toEqual({ days: 2, from: "2024-02-01", to: "2024-02-02" });
  });

  it("finds the first I love you, and falls back to love", () => {
    expect(
      run([say("2023-10-14T21:00", "Ann", "I love you"), say("2023-11-01T21:00", "Bob", "i love you too")]).firstLove,
    ).toEqual({ date: "2023-10-14", said: "i-love-you" });
    expect(run([say("2024-01-02T09:00", "Ann", "I love rainy days")]).firstLove).toEqual({ date: "2024-01-02", said: "love" });
    expect(run([say("2024-01-02T09:00", "Ann", "hello")]).firstLove).toBeNull();
  });

  it("leaves excluded days out of the first I love you", () => {
    const stats = run(
      [say("2024-01-01T09:00", "Ann", "I love you"), say("2024-01-03T09:00", "Bob", "I love you")],
      { excludeDates: [{ from: "2024-01-01", to: "2024-01-01" }] },
    );
    expect(stats.firstLove).toEqual({ date: "2024-01-03", said: "i-love-you" });
  });

  it("counts emoji only in affectionate messages, and keeps the top five", () => {
    const stats = run([
      say("2024-01-01T09:00", "Ann", "love ❤️❤️😂"),
      say("2024-01-01T09:01", "Bob", "hello 🎉🎉🎉"),
      say("2024-01-01T09:02", "Ann", "night babe 🥹"),
      say("2024-01-01T09:03", "Bob", "I love you 🥰😘❤️"),
    ]);
    expect(stats.affectionEmojis[0]).toEqual({ emoji: "❤️", count: 3 });
    expect(stats.affectionEmojis).toHaveLength(5);
    expect(new Set(stats.affectionEmojis.map(({ emoji }) => emoji))).toEqual(new Set(["❤️", "😂", "🥹", "🥰", "😘"]));
    expect(stats.affectionEmojis.some(({ emoji }) => emoji === "🎉")).toBe(false);
  });

  it("finds the busiest hour and the faster replier, ignoring overnight gaps", () => {
    const messages = Array.from({ length: 12 }, (_, i) => {
      const day = `2024-01-${String(i + 1).padStart(2, "0")}`;
      return [say(`${day}T21:00`, "Ann", "hi"), say(`${day}T21:01`, "Bob", "hey"), say(`${day}T21:11`, "Ann", "ok")];
    }).flat();
    const stats = run(messages);
    expect(stats.goldenHour).toEqual({ hour: 21, messages: 36, share: 1 });
    expect(stats.fastestResponder).toEqual({ medianSeconds: [600, 60], winner: 1 });
  });

  it("builds a word cloud without filler words or kisses", () => {
    const text = "the tacos beach garden pizza lasagne curry holiday it's xx haha kitchen";
    const words = run([say("2024-01-01T10:00", "Ann", text), say("2024-01-01T10:01", "Bob", text + " tacos")]).wordCloud;
    expect(words?.[0]).toEqual({ word: "tacos", count: 3 });
    expect(words?.map((w) => w.word)).toEqual(["tacos", "beach", "curry", "garden", "holiday", "kitchen", "lasagne", "pizza"]);
  });

  it("returns null for stats with too little to go on", () => {
    expect(run([say("2024-01-01T10:00", "Ann", "hi")])).toMatchObject({
      goldenHour: null, loveStreak: null, wordCloud: null, fastestResponder: null,
    });
  });
});
