export const PLATFORMS = [
  "whatsapp",
  "messenger",
  "instagram",
  "telegram",
  "imessage",
] as const;

export type Platform = (typeof PLATFORMS)[number];

export interface Message {
  /**
   * The local clock time of the message, stored as if it were UTC. Most exports
   * give a clock time with no time zone, so always read this with getUTC*().
   */
  timestamp: number;
  sender: string;
  text: string;
  platform: Platform;
}

export type DateOrder = "dmy" | "mdy" | "ymd";

export interface DateOrderGuess {
  order: DateOrder;
  /** False when the file reads equally well as day-first and month-first. */
  certain: boolean;
}

export interface ParsedChat {
  id: string;
  title: string;
  platform: Platform;
  messages: Message[];
  dateOrder?: DateOrderGuess;
}

export interface SourceFile {
  path: string;
  text: string;
}

export interface ParseHints {
  /** Settles formats that two apps share, such as Messenger and Instagram. */
  platform?: Platform;
  dateOrder?: DateOrder;
}

export type ParserInput =
  | { kind: "text"; path: string; text: string }
  | { kind: "json"; path: string; json: unknown };

export interface ChatParser {
  matches(input: ParserInput): boolean;
  parse(input: ParserInput, hints: ParseHints): ParsedChat[];
}
