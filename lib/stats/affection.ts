import { splitEmoji } from "@/lib/emoji";

import { countILoveYou, countLove, type WordMatcher } from "./match";

const LETTER_OR_DIGIT = String.raw`[\p{L}\p{N}]`;

/** The user's pattern, with whole-word edges that also work outside A to Z. */
const FIRST_I_LOVE_YOU = new RegExp(
  String.raw`(?<!${LETTER_OR_DIGIT})i\s+love\s+(?:you|ya|u)(?!${LETTER_OR_DIGIT})`,
  "iu",
);

const LOVE_WORD = new RegExp(String.raw`(?<!${LETTER_OR_DIGIT})love(?!${LETTER_OR_DIGIT})`, "iu");

export const saysILoveYou = (text: string) => FIRST_I_LOVE_YOU.test(text);

export const mentionsLove = (text: string) => LOVE_WORD.test(text);

/** True when the message is affectionate enough to count emoji and a love streak. */
export function isAffectionate(text: string, petNames: WordMatcher[]): boolean {
  if (countLove(text) > 0 || countILoveYou(text) > 0) return true;
  return petNames.some((matcher) => matcher.count(text) > 0);
}

export function countEmoji(text: string, into: Map<string, number>): void {
  for (const part of splitEmoji(text)) {
    if (part.emoji) into.set(part.text, (into.get(part.text) ?? 0) + 1);
  }
}

export function topEmoji(counts: Map<string, number>, limit = 5): { emoji: string; count: number }[] {
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([emoji, count]) => ({ emoji, count }));
}
