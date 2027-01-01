import type { ChatStats } from "@/lib/stats/types";

import type { ExtraStat } from "./types";

export interface PersonValue {
  name: string;
  value: number;
}

export type CardBubble =
  | { kind: "love-chart"; title: string; months: { label: string; count: number }[] }
  | { kind: "count"; title: string; total: number; split: PersonValue[] }
  | { kind: "kisses"; title: string; people: PersonValue[] }
  | { kind: "pet-names"; title: string; period: string; names: { name: string; total: number; counts: number[] }[] }
  | { kind: "fact"; title: string; value: string; detail: string }
  | { kind: "word-cloud"; title: string; words: { word: string; count: number }[] }
  | { kind: "note"; text: string };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MAX_PET_NAMES = 4;

export function formatNumber(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+$)/g, ",");
}

/** Short enough to sit above a narrow bar, such as "13.6k". */
export function formatCompact(value: number): string {
  if (value < 1000) return String(value);
  const thousands = value / 1000;
  return `${thousands < 10 ? thousands.toFixed(1).replace(/\.0$/, "") : Math.round(thousands)}k`;
}

/** First names only, unless both people share one. */
export function shortNames(people: string[]): string[] {
  const first = people.map((name) => name.split(" ")[0] ?? name);
  return new Set(first).size === first.length ? first : people;
}

function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return `${day} ${MONTHS[(month ?? 1) - 1]} ${year}`;
}

/** The months a chart covers, such as "Jan 2024 to Mar 2025". */
function formatPeriod(from: string, to: string): string {
  const [start, end] = [from, to].map((date) => formatDate(date).replace(/^\d+ /, ""));
  return start === end ? (start ?? "") : `${start} to ${end}`;
}

function formatHour(hour: number): string {
  if (hour % 24 === 0) return "midnight";
  if (hour === 12) return "midday";
  return `${hour % 12}${hour < 12 ? "am" : "pm"}`;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return "under a minute";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return minutes === 1 ? "a minute" : `${minutes} minutes`;
  const hours = Math.round(minutes / 60);
  return hours === 1 ? "an hour" : `${hours} hours`;
}

const split = (stats: ChatStats, values: number[]): PersonValue[] =>
  shortNames(stats.people).map((name, i) => ({ name, value: values[i] ?? 0 }));

/** The four stats that come with every card. Each has a friendly line for empty results. */
export function includedBubbles(stats: ChatStats): CardBubble[] {
  const firstActive = stats.loveByMonth.findIndex(({ messages }) => messages > 0);
  const months = stats.loveByMonth.slice(Math.max(0, firstActive));
  const loves = months.reduce((sum, { count }) => sum + count, 0);
  const names = stats.petNames.names.slice(0, MAX_PET_NAMES);

  return [
    loves > 0
      ? {
          kind: "love-chart",
          title: `We said “love” ${loves === 1 ? "once" : `${formatNumber(loves)} times`} in ${
            months.length === 12 ? "a year" : months.length === 1 ? "a month" : `${months.length} months`
          }`,
          months: months.map(({ month, count }) => ({
            label: (MONTHS[Number(month.slice(5)) - 1] ?? "").slice(0, 1),
            count,
          })),
        }
      : { kind: "note", text: "Not one “love” in the last year. This card should fix that." },
    stats.iLoveYou.total > 0
      ? {
          kind: "count",
          title: "Times we said “I love you”",
          total: stats.iLoveYou.total,
          split: split(stats, stats.iLoveYou.perPerson),
        }
      : { kind: "note", text: "We never typed “I love you”. So here it is, in print: I love you." },
    stats.kisses.total > 0
      ? { kind: "kisses", title: "Kisses per message", people: split(stats, stats.kisses.averagePerMessage) }
      : { kind: "note", text: "No kisses in our chat yet. Here’s the first one: x" },
    names.length > 0
      ? {
          kind: "pet-names",
          title: "What we call each other",
          period: formatPeriod(stats.firstDate, stats.lastDate),
          names: names.map(({ name, total, counts }) => ({ name, total, counts })),
        }
      : { kind: "note", text: "No pet names yet. Suggestions welcome." },
  ];
}

const EXTRA_BUILDERS: Record<ExtraStat, (stats: ChatStats) => CardBubble | null> = {
  "golden-hour": ({ goldenHour }) =>
    goldenHour && {
      kind: "fact",
      title: "Our golden hour",
      value: `${formatHour(goldenHour.hour)} to ${formatHour(goldenHour.hour + 1)}`,
      detail: `${Math.max(1, Math.round(goldenHour.share * 100))}% of our messages`,
    },
  "love-streak": ({ loveStreak }) =>
    loveStreak && {
      kind: "fact",
      title: "Longest “love” streak",
      value: `${formatNumber(loveStreak.days)} days in a row`,
      detail: `${formatDate(loveStreak.from)} to ${formatDate(loveStreak.to)}`,
    },
  "word-cloud": ({ wordCloud }) =>
    wordCloud && { kind: "word-cloud", title: "Our favourite words", words: wordCloud },
  "fastest-responder": ({ fastestResponder, people }) => {
    if (!fastestResponder) return null;
    const { winner, medianSeconds } = fastestResponder;
    return {
      kind: "fact",
      title: "Fastest replier",
      value: winner === null ? "It’s a draw" : (shortNames(people)[winner] ?? ""),
      detail: `usually within ${formatDuration(medianSeconds[winner ?? 0] ?? 0)}`,
    };
  },
};

/** Null means the chat has too little to go on, so the extra should not be offered. */
export function extraBubble(stats: ChatStats, extra: ExtraStat): CardBubble | null {
  return EXTRA_BUILDERS[extra](stats);
}
