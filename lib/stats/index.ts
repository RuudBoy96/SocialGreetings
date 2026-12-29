import type { Message } from "@/lib/parser/types";

import { countEmoji, isAffectionate, mentionsLove, saysILoveYou, topEmoji } from "./affection";
import { findLoveThings } from "./loveThings";
import {
  anyWordPattern,
  countILoveYou,
  countKisses,
  countLove,
  DEFAULT_PET_NAMES,
  normaliseWord,
  petNameMatcher,
} from "./match";
import { STOPWORDS } from "./stopwords";
import type { AnalysisOptions, ChatStats, DateRange, MonthCount } from "./types";

const DAY_MS = 86_400_000;
const MAX_REPLY_MS = 6 * 60 * 60 * 1000;
const MIN_REPLIES = 5;
const MIN_MESSAGES_FOR_HOUR = 20;
const MIN_CLOUD_WORDS = 8;
const MAX_CLOUD_WORDS = 40;

interface PersonMessage {
  time: number;
  person: number;
  text: string;
}

const isoDate = (time: number) => new Date(time).toISOString().slice(0, 10);
const monthIndex = (time: number) => {
  const date = new Date(time);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};
const monthLabel = (index: number) =>
  `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;

function toTimeRange({ from, to }: DateRange): [number, number] | null {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return [Math.min(start, end), Math.max(start, end) + DAY_MS];
}

function selectMessages(messages: Message[], options: AnalysisOptions): PersonMessage[] {
  const personOf = new Map<string, number>();
  options.people.forEach((person, index) => {
    for (const alias of person.aliases) personOf.set(alias, index);
  });
  const excluded = anyWordPattern(options.excludeWords ?? []);
  const ranges = (options.excludeDates ?? []).map(toTimeRange).filter((range) => range !== null);

  const selected: PersonMessage[] = [];
  for (const { sender, timestamp: time, text } of messages) {
    const person = personOf.get(sender);
    if (person === undefined) continue;
    if (ranges.some(([start, end]) => time >= start && time < end)) continue;
    if (excluded?.test(text.replace(/[’‘]/g, "'"))) continue;
    selected.push({ time, person, text });
  }
  return selected;
}

function loveByMonth(messages: PersonMessage[], loves: number[], last: number): MonthCount[] {
  const end = monthIndex(last);
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: monthLabel(end - 11 + i),
    count: 0,
    messages: 0,
  }));
  messages.forEach((message, i) => {
    const month = months[monthIndex(message.time) - (end - 11)];
    if (!month) return;
    month.count += loves[i] ?? 0;
    month.messages++;
  });
  return months;
}

function petNames(
  messages: PersonMessage[],
  options: AnalysisOptions,
  first: number,
  last: number,
): ChatStats["petNames"] {
  const removed = new Set((options.removePetNames ?? []).map(normaliseWord));
  const words = new Set([...DEFAULT_PET_NAMES, ...(options.addPetNames ?? [])].map(normaliseWord));
  const start = monthIndex(first);
  const span = monthIndex(last) - start + 1;
  const [unit, size] =
    span <= 12 ? (["month", 1] as const) : span <= 36 ? (["quarter", 3] as const) : (["year", 12] as const);
  const firstPeriod = Math.floor(start / size);
  const periodCount = Math.floor(monthIndex(last) / size) - firstPeriod + 1;
  const periods = Array.from({ length: periodCount }, (_, i) => {
    const month = (firstPeriod + i) * size;
    const year = Math.floor(month / 12);
    if (unit === "year") return String(year);
    return unit === "quarter" ? `${year}-Q${(month % 12) / 3 + 1}` : monthLabel(month);
  });

  const names = [...words]
    .filter((word) => word && !removed.has(word))
    .map((word) => {
      const matcher = petNameMatcher(word);
      const stat = {
        name: word,
        total: 0,
        perPerson: options.people.map(() => 0),
        counts: periods.map(() => 0),
      };
      for (const { text, time, person } of messages) {
        const found = matcher.count(text);
        if (found === 0) continue;
        const period = Math.floor(monthIndex(time) / size) - firstPeriod;
        stat.total += found;
        stat.perPerson[person] = (stat.perPerson[person] ?? 0) + found;
        stat.counts[period] = (stat.counts[period] ?? 0) + found;
      }
      return stat;
    })
    .filter((stat) => stat.total > 0)
    .sort((a, b) => b.total - a.total);
  return { unit, periods, names };
}

function goldenHour(messages: PersonMessage[]): ChatStats["goldenHour"] {
  if (messages.length < MIN_MESSAGES_FOR_HOUR) return null;
  const hours = new Array<number>(24).fill(0);
  for (const { time } of messages) {
    const hour = new Date(time).getUTCHours();
    hours[hour] = (hours[hour] ?? 0) + 1;
  }
  const busiest = Math.max(...hours);
  return { hour: hours.indexOf(busiest), messages: busiest, share: busiest / messages.length };
}

/** The longest run of days in a row with an affectionate message. */
function loveStreak(days: Set<number>): ChatStats["loveStreak"] {
  let best = { length: 0, end: 0 };
  let length = 0;
  let previous = NaN;
  for (const day of [...days].sort((a, b) => a - b)) {
    length = day === previous + 1 ? length + 1 : 1;
    previous = day;
    if (length > best.length) best = { length, end: day };
  }
  if (best.length < 1) return null;
  return {
    days: best.length,
    from: isoDate((best.end - best.length + 1) * DAY_MS),
    to: isoDate(best.end * DAY_MS),
  };
}

function wordCloud(messages: PersonMessage[]): ChatStats["wordCloud"] {
  const counts = new Map<string, number>();
  for (const { text } of messages) {
    for (const word of normaliseWord(text).match(/\p{L}[\p{L}']+/gu) ?? []) {
      const trimmed = word.replace(/'(?:s)?$/, "");
      if (trimmed.length < 3 || STOPWORDS.has(word) || STOPWORDS.has(trimmed)) continue;
      if (/^x[xo]*$|^(?:ha|he)+h?$/.test(trimmed)) continue;
      counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
    }
  }
  const words = [...counts]
    .filter(([, count]) => count > 1)
    .sort(([wordA, a], [wordB, b]) => b - a || wordA.localeCompare(wordB))
    .slice(0, MAX_CLOUD_WORDS)
    .map(([word, count]) => ({ word, count }));
  return words.length >= MIN_CLOUD_WORDS ? words : null;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  return sorted.length % 2 ? upper : ((sorted[middle - 1] ?? 0) + upper) / 2;
}

/** Long gaps are left out, since they are usually sleep or a new conversation. */
function fastestResponder(messages: PersonMessage[], people: number): ChatStats["fastestResponder"] {
  if (people !== 2) return null;
  const replies: [number[], number[]] = [[], []];
  let previous: PersonMessage | undefined;
  for (const message of messages) {
    if (previous && previous.person !== message.person) {
      const gap = message.time - previous.time;
      if (gap <= MAX_REPLY_MS) replies[message.person === 0 ? 0 : 1].push(gap / 1000);
    }
    previous = message;
  }
  if (replies.some((list) => list.length < MIN_REPLIES)) return null;
  const [first, second] = [median(replies[0]), median(replies[1])];
  return {
    medianSeconds: [first, second],
    winner: first === second ? null : first < second ? 0 : 1,
  };
}

/** Works out every card stat. Expects messages in time order. */
export function analyse(allMessages: Message[], options: AnalysisOptions): ChatStats | null {
  const messages = selectMessages(allMessages, options);
  const first = messages[0]?.time;
  const last = messages.at(-1)?.time;
  if (first === undefined || last === undefined) return null;

  const zeroes = () => options.people.map(() => 0);
  const sent = zeroes();
  const iLoveYou = zeroes();
  const kisses = zeroes();
  const removed = new Set((options.removePetNames ?? []).map(normaliseWord));
  const petMatchers = [...new Set([...DEFAULT_PET_NAMES, ...(options.addPetNames ?? [])].map(normaliseWord))]
    .filter((word) => word && !removed.has(word))
    .map(petNameMatcher);

  const loveDays = new Set<number>();
  const emojiCounts = new Map<string, number>();
  let firstSaid: number | undefined;
  let firstLoveWord: number | undefined;
  const loves = messages.map(({ text, person, time }) => {
    const love = countLove(text);
    sent[person] = (sent[person] ?? 0) + 1;
    iLoveYou[person] = (iLoveYou[person] ?? 0) + countILoveYou(text);
    kisses[person] = (kisses[person] ?? 0) + countKisses(text);
    if (firstSaid === undefined && saysILoveYou(text)) firstSaid = time;
    if (firstLoveWord === undefined && mentionsLove(text)) firstLoveWord = time;
    if (isAffectionate(text, petMatchers)) {
      loveDays.add(Math.floor(time / DAY_MS));
      countEmoji(text, emojiCounts);
    }
    return love;
  });
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const firstLove =
    firstSaid !== undefined
      ? { date: isoDate(firstSaid), said: "i-love-you" as const }
      : firstLoveWord !== undefined
        ? { date: isoDate(firstLoveWord), said: "love" as const }
        : null;

  return {
    people: options.people.map((person) => person.name),
    messages: { total: messages.length, perPerson: sent },
    firstDate: isoDate(first),
    lastDate: isoDate(last),
    loveByMonth: loveByMonth(messages, loves, last),
    iLoveYou: { total: sum(iLoveYou), perPerson: iLoveYou },
    kisses: {
      total: sum(kisses),
      perPerson: kisses,
      averagePerMessage: kisses.map((total, i) => (sent[i] ? total / sent[i] : 0)),
    },
    petNames: petNames(messages, options, first, last),
    loveThings: findLoveThings(messages),
    firstLove,
    affectionEmojis: topEmoji(emojiCounts),
    goldenHour: goldenHour(messages),
    loveStreak: loveStreak(loveDays),
    wordCloud: wordCloud(messages),
    fastestResponder: fastestResponder(messages, options.people.length),
  };
}
