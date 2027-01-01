import { describe, expect, it } from "vitest";

import { sampleCard } from "@/lib/samples/card";
import type { ChatStats } from "@/lib/stats/types";

import { extraBubble, formatCompact, formatNumber, includedBubbles, shortNames } from "./bubbles";
import { heartOutline, insideTest, layoutHeartCloud, wordRect } from "./heart-cloud";
import { fitMessage } from "./message";
import { CARD_LIMITS, EXTRA_STATS } from "./types";

const { stats } = await sampleCard();

const emptyStats: ChatStats = {
  ...stats,
  loveByMonth: stats.loveByMonth.map((month) => ({ ...month, count: 0 })),
  iLoveYou: { total: 0, perPerson: [0, 0] },
  kisses: { total: 0, perPerson: [0, 0], averagePerMessage: [0, 0] },
  petNames: { ...stats.petNames, names: [] },
  firstLove: null,
  affectionEmojis: [],
  goldenHour: null,
  loveStreak: null,
  wordCloud: null,
  fastestResponder: null,
};

describe("bubbles", () => {
  it("turns stats into the four included bubbles", () => {
    expect(includedBubbles(stats).map(({ kind }) => kind)).toEqual(["love-chart", "count", "kisses", "pet-names"]);
  });

  it("uses a friendly line instead of an empty chart", () => {
    expect(includedBubbles(emptyStats).every(({ kind }) => kind === "note")).toBe(true);
    expect(EXTRA_STATS.map((extra) => extraBubble(emptyStats, extra))).toEqual([null, null, null, null]);
  });

  it("leaves out months before the chat began", () => {
    const loveByMonth = stats.loveByMonth.map((month, i) => (i < 9 ? { ...month, count: 0, messages: 0 } : month));
    const [chart] = includedBubbles({ ...stats, loveByMonth });
    expect(chart).toMatchObject({ kind: "love-chart", title: expect.stringContaining("in 3 months") });
    expect(chart?.kind === "love-chart" && chart.months).toHaveLength(3);
  });

  it("writes hours the way people say them", () => {
    const at = (hour: number) => extraBubble({ ...stats, goldenHour: { hour, messages: 5, share: 0.001 } }, "golden-hour");
    expect(at(23)).toMatchObject({ value: "11pm to midnight", detail: "1% of our messages" });
    expect(at(0)).toMatchObject({ value: "midnight to 1am" });
    expect(at(11)).toMatchObject({ value: "11am to midday" });
  });

  it("says when neither person is faster", () => {
    const draw = { ...stats, fastestResponder: { winner: null, medianSeconds: [40, 40] } };
    expect(extraBubble(draw, "fastest-responder")).toMatchObject({ value: "It’s a draw", detail: "usually within under a minute" });
  });

  it("formats numbers and names", () => {
    expect([0, 999, 1000, 1234567].map(formatNumber)).toEqual(["0", "999", "1,000", "1,234,567"]);
    expect([999, 1000, 8600, 27100].map(formatCompact)).toEqual(["999", "1k", "8.6k", "27k"]);
    expect(shortNames(["Ella Jones", "Josh Lee"])).toEqual(["Ella", "Josh"]);
    expect(shortNames(["Sam Jones", "Sam Lee"])).toEqual(["Sam Jones", "Sam Lee"]);
  });
});

describe("heart word cloud", () => {
  const [width, height] = [250, 214];
  const lists = {
    sample: stats.wordCloud ?? [],
    long: ["extraordinarily", "congratulations", "mmmmmmmmmmmm", "love"].map((word) => ({ word, count: 9 })),
    many: Array.from({ length: 60 }, (_, i) => ({ word: `word${i}`, count: 60 - i })),
  };

  it.each(Object.entries(lists))("keeps %s words inside the heart without overlaps", (_, words) => {
    const isInside = insideTest(heartOutline(width, height));
    const cloud = layoutHeartCloud(words, width, height);
    const rects = cloud.map(wordRect);
    expect(cloud.length).toBeGreaterThanOrEqual(Math.min(words.length, 4));
    rects.forEach((a, i) => {
      for (const x of [a.left, a.right]) for (const y of [a.top, a.bottom]) expect(isInside(x, y)).toBe(true);
      for (const b of rects.slice(i + 1)) {
        expect(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).toBe(false);
      }
    });
  });

  it("gives the same layout every time, with the top word largest", () => {
    const cloud = layoutHeartCloud(lists.sample, width, height);
    expect(layoutHeartCloud(lists.sample, width, height)).toEqual(cloud);
    expect(cloud[0]?.word).toBe(lists.sample[0]?.word);
    expect(cloud[0]?.size).toBe(Math.max(...cloud.map(({ size }) => size)));
  });
});

describe("fitMessage", () => {
  const message = { greeting: "Happy birthday", body: "Love you lots", signOff: "Ella" };

  it("uses large type for short messages and smaller type for long ones", () => {
    const short = fitMessage(message);
    const long = fitMessage({ ...message, body: "Love you lots and lots ".repeat(21) });
    expect(short).toMatchObject({ body: 25, fits: true });
    expect(long.fits).toBe(true);
    expect(long.body).toBeLessThan(short.body);
  });

  it("fits the longest text allowed, even in capitals", () => {
    const words = (length: number) => "HAPPY BIRTHDAY MUMMY AND WILMA ".repeat(length).slice(0, length);
    const { greeting, body, signOff } = CARD_LIMITS;
    expect(fitMessage({ greeting: words(greeting), body: words(body), signOff: words(signOff) }).fits).toBe(true);
  });

  it("says when there are too many lines to print", () => {
    expect(fitMessage({ ...message, body: "a\n".repeat(60) }).fits).toBe(false);
  });
});
