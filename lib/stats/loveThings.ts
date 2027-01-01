import { splitEmoji } from "@/lib/emoji";

import { PROFANITY } from "./profanity";
import { STOPWORDS } from "./stopwords";
import type { LoveThing } from "./types";

/** The longest phrase that is offered for a bubble, counted in characters. */
export const MAX_THING_LENGTH = 60;
/** The best phrases kept for the collage and its spares. */
export const MAX_THINGS = 80;
const MAX_CLAUSE = 160;
const RAMBLE_LENGTH = 45;

export interface PersonText {
  person: number;
  text: string;
  /** Local clock time, stored as if it were UTC. */
  time?: number;
}

const END = String.raw`(?![\p{L}\p{N}])`;

const I_LOVE =
  /(?<![\p{L}\p{N}'’])((?:i|we)\s+(?:(?:really|absolutely|so|genuinely|just|always|still|also|do)\s+)?love)\s+([^.!?\n,;]+)/giu;

const LINK = /(?:https?:\/\/|www\.)\S+/gi;

/** Where one thought usually ends when people leave out the punctuation. */
const CUT = new RegExp(
  String.raw`\s+(?:but|because|cause|cos|coz|cuz|though|tho|although|except|lol|lmao|omg|tbh|btw|ngl|ha(?:ha)+h?` +
    String.raw`|(?:and|so)\s+(?:i|we|you|u|he|she|they|it|then|now)|i|i'm|i'll|we|we're)(?![\p{L}\p{N}'])` +
    String.raw`|\s+[-–—]+\s|[()[\]{}"“”:<>|/\\]`,
  "iu",
);
const KISSES = /(?<![\p{L}\p{N}'-])x[xo]*(?!\s+factor|[\p{L}\p{N}'-])|(?<=\p{L})(?<!x)x{2,}(?![\p{L}\p{N}])/iu;
const LOOSE_END = /\s+(?:and|or|the|a|an|my|your|our|of|with|for|in|on|at|to|is|are|when|if|that|this|so|as|just)$/iu;

const AFFECTION = new RegExp(`^(?:yo+u+|u+|y+a+|ye|yous|us|my life|in love)${END}`, "iu");
/** Words that never start a clear "thing", such as "it" in "i love it when". */
const FILLER = new RegExp(
  "^(?:it|it's|its|them|one|to|how|when|if|what|where|who|why|about|is|are|was|and|or|him|he|she|they|me|myself|yourself" +
    `|everyone|everybody|everything|both|so|too|more|as|for|from|with|not|having to|(?:her|all)(?=$| (?:so|too|and|of)))${END}`,
  "iu",
);
/** These need a clear thing after them: "watching old films" but not "watching you". */
const POINTER = new RegExp(`^(?:this|that|those|these)${END}`, "iu");
const ACTIVITY = new RegExp(
  "^(?:doing|going|being|getting|having|making|seeing|hearing|talking|thinking|feeling|knowing|watching|spending" +
    `|saying|telling|looking|taking|coming|waking|living)${END}`,
  "iu",
);
const LEADING_PREPOSITION = /^(?:to|with|on|in|at|for|about|up|out|like|into|back)\s+/iu;
const NOT_A_THING = new Set(
  "i you u ya we he she they it me him them us that this what when how if is are was were am be been do does did don't can can't will would have has had so too much to just not there here".split(" "),
);
/** "The way" and similar only mean something with the words that were cut off. */
const UNFINISHED = /^(?:the|a|an|my|our|your)?\s*(?:way|fact|idea|thought|feeling|time|bit|part|one|ones|thing|things|stuff|sound|look)s?$/iu;

const WHIMSY =
  /(?<!\p{L})(?:rainy|sunny|snowy|foggy|stormy|starry|frosty|cosy|cozy|warm|crispy|crunchy|fluffy|tiny|little|silly|soft|sleepy|lazy|quiet|slow|golden|old|wild|weird|wonky|secret|magical|perfect|beautiful|gorgeous|buttery|fresh|homemade|vintage|late-night|midnight|summer|autumn|winter|spring|christmas|sunday|sundays|morning|mornings|our|your)(?!\p{L})/iu;
const HEARTS = /[\u2764\u2665\u{1f493}-\u{1f49f}\u{1f90d}-\u{1f90f}\u{1f970}\u{1f60d}\u{1f9e1}\u{1fa75}-\u{1fa77}]/u;

const words = (text: string) => text.split(/\s+/).filter(Boolean);
const stem = (word: string) => word.toLowerCase().split("'")[0] ?? "";

function isClearThing(phrase: string): boolean {
  const parts = words(phrase);
  return parts.length >= 2 && !parts.some((word) => NOT_A_THING.has(stem(word)) || NOT_A_THING.has(word.toLowerCase()));
}

function isExcluded(thing: string): boolean {
  if (AFFECTION.test(thing) || FILLER.test(thing) || UNFINISHED.test(thing)) return true;
  if (POINTER.test(thing)) return !isClearThing(thing.replace(POINTER, "").trim());
  if (ACTIVITY.test(thing)) {
    return !isClearThing(thing.replace(ACTIVITY, "").trim().replace(LEADING_PREPOSITION, ""));
  }
  if (PROFANITY.test(thing) || /\d{5}|\d[\d\s-]{7}|@/.test(thing)) return true;
  return words(thing).every((word) => STOPWORDS.has(word.toLowerCase()) || !/\p{L}{2}/u.test(word));
}

/** Tidies what came after "love" into a short phrase and the emoji that followed it. */
function tidy(clause: string): { thing: string; emoji: string } {
  const start = clause.slice(0, MAX_CLAUSE).replace(/[’‘]/g, "'").replace(/[*_~]/g, "");
  let thing = "";
  const emoji: string[] = [];
  for (const part of splitEmoji(start.split(CUT)[0] ?? "")) {
    if (part.emoji) {
      if (emoji.length < 3) emoji.push(part.text);
    } else if (emoji.length === 0) {
      thing = part.text;
    } else if (part.text.trim()) {
      break;
    }
  }
  thing = (thing.split(KISSES)[0] ?? "").replace(/\s+/g, " ").trim();
  while (LOOSE_END.test(thing)) thing = thing.replace(LOOSE_END, "");
  return { thing: thing.replace(/[^\p{L}\p{N}')]+$/u, ""), emoji: emoji.join("") };
}

/** The same for "my cats", "Cats", "the cat" and "cats so much". */
function duplicateKey(thing: string): string {
  return words(
    thing
      .toLowerCase()
      .replace(/\s+(?:so+ much|too|as well|really|right now|today)$/u, "")
      .replace(/(\p{L})\1{2,}/gu, "$1")
      .replace(/[^\p{L}\p{N}\s]/gu, ""),
  )
    .filter((word, i, all) => all.length === 1 || !/^(?:the|a|an|my|our|your|some|this|that|those|these|all)$/.test(word))
    .map((word) => (word.length > 3 ? word.replace(/(?<!s)s$/, "") : word))
    .sort()
    .join(" ");
}

/** True when one letter was added, dropped or changed. First letters are left alone: a cake is not a bake. */
function isTypo(a: string, b: string): boolean {
  if (a.length < 6 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [restA, restB] = [a.slice(i), b.slice(i)];
  if (!/\p{L}$/u.test(a.slice(0, i)) || /^\P{L}/u.test(restA) || /^\P{L}/u.test(restB)) return false;
  return restA.slice(1) === restB.slice(1) || restA.slice(1) === restB || restA === restB.slice(1);
}

function score(text: string, thing: string, count: number): number {
  const length = words(thing).length;
  let total = length >= 2 && length <= 6 ? 3 : length === 1 ? 1 : 0;
  total += Math.min(4, Math.log2(count) * 1.6);
  if (WHIMSY.test(thing)) total += 1.5;
  if (HEARTS.test(text)) total += 1;
  if (text.length > RAMBLE_LENGTH) total -= 2 + (text.length - RAMBLE_LENGTH) * 0.15;
  if (words(thing).some((word) => NOT_A_THING.has(stem(word)))) total -= 1.5;
  return total;
}

interface Group {
  key: string;
  count: number;
  perPerson: Map<number, number>;
  /** The nicest wording seen for each person. */
  best: Map<number, { text: string; thing: string; score: number }>;
  /** The earliest time this thing was said. */
  first: number;
}

const isoDate = (time: number) => (time > 0 ? new Date(time).toISOString().slice(0, 10) : "");

function collect(messages: Iterable<PersonText>): Group[] {
  const groups = new Map<string, Group>();
  for (const { person, text, time = 0 } of messages) {
    if (!/love/i.test(text)) continue;
    for (const [, opening = "", clause = ""] of text.replace(LINK, "\n").matchAll(I_LOVE)) {
      const { thing, emoji } = tidy(clause);
      if (!thing || isExcluded(thing)) continue;
      const phrase = [opening.replace(/\s+/g, " "), thing, emoji].filter(Boolean).join(" ");
      if (phrase.length > MAX_THING_LENGTH) continue;
      const key = duplicateKey(thing);
      if (!key) continue;
      let group = groups.get(key);
      if (!group) groups.set(key, (group = { key, count: 0, perPerson: new Map(), best: new Map(), first: time }));
      if (time > 0 && (group.first === 0 || time < group.first)) group.first = time;
      group.count++;
      group.perPerson.set(person, (group.perPerson.get(person) ?? 0) + 1);
      const wording = { text: phrase, thing, score: score(phrase, thing, 1) };
      if (wording.score > (group.best.get(person)?.score ?? -Infinity)) group.best.set(person, wording);
    }
  }
  return [...groups.values()];
}

/**
 * Finds the things people say they love, such as "i love rainy Sundays". The best come
 * first, taking turns between the two people for as long as both have some left.
 */
export function findLoveThings(messages: Iterable<PersonText>, limit = MAX_THINGS): LoveThing[] {
  const ranked = collect(messages)
    .map(({ key, count, perPerson, best, first }) => {
      const [person] = [...perPerson].sort(([a, x], [b, y]) => y - x || a - b)[0] ?? [0];
      const { text = "", thing = "" } = best.get(person) ?? {};
      return { id: key, text, person, count, date: isoDate(first), score: score(text, thing, count) };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, limit * 5);

  const queues = new Map<number, LoveThing[]>();
  const kept: LoveThing[] = [];
  for (const { id, text, person, count, date } of ranked) {
    const twin = kept.find((other) => isTypo(other.id, id));
    if (twin) {
      twin.count += count;
      if (date && (!twin.date || date < twin.date)) twin.date = date;
      continue;
    }
    const item = { id, text, person, count, date };
    kept.push(item);
    queues.set(person, [...(queues.get(person) ?? []), item]);
  }

  const turns = [...queues.values()];
  const result: LoveThing[] = [];
  for (let i = 0; result.length < Math.min(limit, kept.length); i++) {
    for (const queue of turns) {
      const next = queue[i];
      if (next && result.length < limit) result.push(next);
    }
  }
  return result;
}
