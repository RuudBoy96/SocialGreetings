import { existsSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { splitEmoji } from "./emoji";

const keys = (text: string) => splitEmoji(text).flatMap(({ emoji }) => emoji ?? []);

describe("splitEmoji", () => {
  it("splits emoji from the words around them", () => {
    expect(splitEmoji("Happy 🎂 day")).toEqual([{ text: "Happy " }, { text: "🎂", emoji: "1f382" }, { text: " day" }]);
    expect(splitEmoji("")).toEqual([]);
  });

  it("keeps joined emoji, skin tones, flags and keycaps whole", () => {
    const emoji = ["👩‍❤️‍👨", "🏳️‍🌈", "👍🏽", "🇬🇧", "🏴󠁧󠁢󠁳󠁣󠁴󠁿", "3️⃣", "❤️", "🫶"];
    expect(splitEmoji(emoji.join("")).map(({ text }) => text)).toEqual(emoji);
    for (const key of keys(emoji.join(""))) {
      const files = [key, key.replace(/^(1f3f3|2764)/, "$1-fe0f"), key.replace("2764", "2764-fe0f")];
      expect(files.some((file) => existsSync(`node_modules/@twemoji/svg/${file}.svg`)), key).toBe(true);
    }
  });

  it("leaves numbers and plain symbols as text", () => {
    expect(keys("Call 07700 #1 * © 2026 ™")).toEqual([]);
  });
});
