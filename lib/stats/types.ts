export interface Person {
  /** The name shown on the card. */
  name: string;
  /** Every name this person has in the chat, so changed names can be merged. */
  aliases: string[];
}

export interface DateRange {
  /** Inclusive dates written as YYYY-MM-DD. */
  from: string;
  to: string;
}

export interface AnalysisOptions {
  /** One or two people. Messages from anyone else are left out. */
  people: Person[];
  /** A message containing any of these words is left out of every stat. */
  excludeWords?: string[];
  excludeDates?: DateRange[];
  addPetNames?: string[];
  removePetNames?: string[];
}

/** One number per person, in the same order as `people`. */
export type PerPerson = number[];

export interface MonthCount {
  /** YYYY-MM */
  month: string;
  count: number;
  /** All messages sent that month, to tell a quiet month from an empty one. */
  messages: number;
}

export interface PetNameStat {
  name: string;
  total: number;
  perPerson: PerPerson;
  /** Matches `periods` by position. */
  counts: number[];
}

/** Something a person said they love, in their own words. */
export interface LoveThing {
  id: string;
  /** The whole phrase, such as "i love rainy Sundays". */
  text: string;
  /** Position in `people`. */
  person: number;
  count: number;
  /** The day this phrase was first said, as YYYY-MM-DD. Empty when the chat gave no date. */
  date: string;
}

export interface ChatStats {
  people: string[];
  messages: { total: number; perPerson: PerPerson };
  firstDate: string;
  lastDate: string;
  loveByMonth: MonthCount[];
  iLoveYou: { total: number; perPerson: PerPerson };
  kisses: { total: number; perPerson: PerPerson; averagePerMessage: PerPerson };
  petNames: { unit: "month" | "quarter" | "year"; periods: string[]; names: PetNameStat[] };
  /** Best first, taking turns between the people. More than a card needs, so some are spare. */
  loveThings: LoveThing[];
  /**
   * The first "I love you", or the first message that says "love" if that never appears.
   * Null when the chat has neither.
   */
  firstLove: { date: string; said: "i-love-you" | "love" } | null;
  /** The five emoji used most often in affectionate messages. Empty when there are none. */
  affectionEmojis: { emoji: string; count: number }[];
  /** These are null when the chat has too little to go on. */
  goldenHour: { hour: number; messages: number; share: number } | null;
  loveStreak: { days: number; from: string; to: string } | null;
  wordCloud: { word: string; count: number }[] | null;
  fastestResponder: { medianSeconds: PerPerson; winner: number | null } | null;
}
