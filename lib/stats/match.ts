const LETTER_OR_DIGIT = String.raw`[\p{L}\p{N}]`;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Matches whole words in any language. JavaScript's \b only knows A to Z. */
function wholeWord(source: string): string {
  return `(?<!${LETTER_OR_DIGIT})(?:${source})(?!${LETTER_OR_DIGIT})`;
}

function wordSource(word: string): string {
  return word.split(" ").map(escapeRegExp).join("\\s+");
}

export function normaliseWord(word: string): string {
  return word.normalize("NFC").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
}

function count(text: string, pattern: RegExp): number {
  return text.match(pattern)?.length ?? 0;
}

const LOVE = new RegExp(wholeWord("love"), "giu");

export function countLove(text: string): number {
  return count(text, LOVE);
}

const LOVE_YOU = String.raw`(?:lo+ve+|luv+)\s+(?:yo+u+|u+|y+a+)`;
const ADVERBS =
  "really|also|still|just|always|do|truly|so|absolutely|honestly|genuinely|definitely|will|will always|fucking|bloody";
const LEAD_INS = "and|but|bye|night|goodnight|morning|ok|okay|yes|yeah|aw+|miss you|thank you|thanks";

/**
 * Needs "I", a lead-in or the start of a phrase before "love you", so "they love you"
 * and "I would love you to come" are not counted.
 */
const I_LOVE_YOU = new RegExp(
  [
    String.raw`(?:(?<!${LETTER_OR_DIGIT})i(?:['’]?ll)?\s+(?:(?:${ADVERBS})\s+){0,3}` +
      String.raw`|(?<!${LETTER_OR_DIGIT})(?:${LEAD_INS})\s+` +
      String.raw`|(?<=^\s*|[^\p{L}\p{N}\s'’]\s*|\n))` +
      String.raw`${LOVE_YOU}(?!${LETTER_OR_DIGIT}|['’]\p{L})`,
    wholeWord("ily+(?:s+m+|m|t|2)?|ilu"),
  ].join("|"),
  "giu",
);

export function countILoveYou(text: string): number {
  return count(text, I_LOVE_YOU);
}

/**
 * Counts x's on their own (x, xx, xoxo) and runs of two or more at the end of a word
 * (nightxx). Skips "next", "x-ray", "2 x 4", "x2" and "@x".
 */
const KISSES =
  /(?<![\p{L}\p{N}@#_])x[xo]*(?![\p{L}\p{N}_=]|[-'’]\p{L}|\s*\d)|(?<=[\p{L}\p{N}])(?<!x)x{2,}(?![\p{L}\p{N}_])/giu;

export function countKisses(text: string): number {
  if (!/x/i.test(text)) return 0;
  let total = 0;
  for (const run of text.match(KISSES) ?? []) total += run.replace(/[^x]/gi, "").length;
  return total;
}

export const DEFAULT_PET_NAMES = [
  "babe", "baby", "loml", "loms", "honey", "darling", "cutie",
  "babes", "bby", "bubs", "hun", "hunny", "sweetheart", "sweetie", "pookie", "my love",
];

/** Everyday nouns too, so "the baby" and "some honey" are not counted. */
const EVERYDAY_NOUNS = new Set(["baby", "honey"]);
const NOT_A_PET_NAME = String.raw`(?<!(?<!${LETTER_OR_DIGIT})(?:a|the|some|his|her|their)\s+)`;

export interface WordMatcher {
  word: string;
  count(text: string): number;
}

/** Matches a pet name, including a stretched ending such as "babeee". */
export function petNameMatcher(name: string): WordMatcher {
  const word = normaliseWord(name);
  const stretch = /\p{L}$/u.test(word) ? "+" : "";
  const guard = EVERYDAY_NOUNS.has(word) ? NOT_A_PET_NAME : "";
  const pattern = new RegExp(guard + wholeWord(wordSource(word) + stretch), "giu");
  return { word, count: (text) => count(text, pattern) };
}

/** Returns a test for messages containing any of the words, or null if there are none. */
export function anyWordPattern(words: string[]): RegExp | null {
  const sources = words.map(normaliseWord).filter(Boolean).map(wordSource);
  return sources.length > 0 ? new RegExp(wholeWord(sources.join("|")), "iu") : null;
}
