import { cleanSender, cleanText, stripInvisible } from "../clean";
import { clockTime, to24Hour } from "../clock";
import type {
  ChatParser,
  DateOrder,
  DateOrderGuess,
  Message,
  ParseHints,
  ParserInput,
  Platform,
} from "../types";

const DATE = String.raw`(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})\.?,?\s+(?:at\s+)?`;
const TIME = String.raw`(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\s*([ap])\.?\s?m\.?)?`;
const IPHONE_HEADER = new RegExp(`^\\[${DATE}${TIME}\\]\\s?(.*)$`, "is");
const ANDROID_HEADER = new RegExp(`^${DATE}${TIME}\\s+[-–]\\s(.*)$`, "is");

/** Group notices that can contain ": " inside a quoted group name. */
const GROUP_NOTICE =
  /^[^:]{1,120}? (?:changed the (?:subject|group name|group description)|created (?:the )?group)\b/i;

const DAY_MS = 86_400_000;

interface Entry {
  line: string;
  date: [number, number, number];
  hour: number;
  minute: number;
  second: number;
  body: string;
  more: string[];
}

function matchHeader(line: string): Entry | null {
  const first = line.charCodeAt(0);
  const isDigit = first >= 48 && first <= 57;
  if (!isDigit && first !== 91) return null;
  const match = (isDigit ? ANDROID_HEADER : IPHONE_HEADER).exec(line);
  if (!match) return null;
  return {
    line,
    date: [Number(match[1]), Number(match[2]), Number(match[3])],
    hour: to24Hour(Number(match[4]), match[7]),
    minute: Number(match[5]),
    second: Number(match[6] ?? 0),
    body: match[8] ?? "",
    more: [],
  };
}

function timeOf(entry: Entry, order: DateOrder): number | null {
  const [a, b, c] = entry.date;
  const [year, month, day] =
    order === "ymd" ? [a, b, c] : order === "mdy" ? [c, a, b] : [c, b, a];
  return clockTime(year, month, day, entry.hour, entry.minute, entry.second);
}

/** Counts impossible dates and jumps back in time under one reading. */
function countProblems(entries: Entry[], order: DateOrder): number {
  let problems = 0;
  let previous = -Infinity;
  for (const entry of entries) {
    const time = timeOf(entry, order);
    if (time === null) {
      problems++;
      continue;
    }
    if (time < previous - DAY_MS) problems++;
    previous = time;
  }
  return problems;
}

function guessDateOrder(entries: Entry[]): DateOrderGuess {
  const yearFirst = entries.filter(({ date }) => date[0] > 31).length;
  if (yearFirst > entries.length / 2) return { order: "ymd", certain: true };
  const dayFirst = countProblems(entries, "dmy");
  const monthFirst = countProblems(entries, "mdy");
  if (dayFirst !== monthFirst) {
    return { order: dayFirst < monthFirst ? "dmy" : "mdy", certain: true };
  }
  const sameEitherWay = entries.every(({ date }) => date[0] === date[1]);
  return { order: "dmy", certain: sameEitherWay };
}

function readEntries(text: string): Entry[] {
  const entries: Entry[] = [];
  for (const rawLine of text.split(/\r\n|\n|\r/)) {
    const entry = matchHeader(rawLine.replace(/^[\u200e\u200f\u202a-\u202e\ufeff]+/, ""));
    if (entry) entries.push(entry);
    else entries.at(-1)?.more.push(rawLine);
  }
  return entries;
}

function toMessage(entry: Entry, timestamp: number, platform: Platform): Message | null {
  if (GROUP_NOTICE.test(stripInvisible(entry.body))) return null;
  const split = /:(?:\s|$)/.exec(entry.body);
  if (!split) return null;
  const firstLine = entry.body.slice(split.index + 1).replace(/^\s/, "");
  // iPhone exports start everything the app wrote with a left-to-right mark.
  if (firstLine.startsWith("\u200e")) return null;
  const sender = cleanSender(entry.body.slice(0, split.index));
  const text = cleanText([firstLine, ...entry.more].join("\n"));
  return sender && text ? { timestamp, sender, text, platform } : null;
}

function titleFrom(path: string): string {
  const name = path.split("/").at(-1) ?? "";
  const match = /^(?:whatsapp chat (?:with|-)|imessage chat with|messages -) ?(.+?)\.(?:txt|zip)$/i.exec(name);
  return match?.[1] ?? "";
}

function platformFor(path: string, hints: ParseHints): Platform {
  const looksLikeIMessage = /imessage|(?:^|\/)messages - /i.test(path);
  return hints.platform === "imessage" || looksLikeIMessage ? "imessage" : "whatsapp";
}

/** Some iMessage tools write the same layout, so this parser reads those too. */
export const whatsappParser: ChatParser = {
  matches(input: ParserInput) {
    if (input.kind !== "text") return false;
    return readEntries(input.text.slice(0, 50_000)).length > 0;
  },
  parse(input, hints) {
    if (input.kind !== "text") return [];
    const entries = readEntries(input.text);
    const dateOrder: DateOrderGuess = hints.dateOrder
      ? { order: hints.dateOrder, certain: true }
      : guessDateOrder(entries);
    const platform = platformFor(input.path, hints);

    const messages: Message[] = [];
    let open: { entry: Entry; time: number } | null = null;
    const finish = () => {
      const message = open && toMessage(open.entry, open.time, platform);
      if (message) messages.push(message);
    };
    for (const entry of entries) {
      const time = timeOf(entry, dateOrder.order);
      if (time === null) {
        // Not a real date, so it was a line of text that looked like a header.
        open?.entry.more.push(entry.line, ...entry.more);
        continue;
      }
      finish();
      open = { entry, time };
    }
    finish();

    return [{ id: input.path, title: titleFrom(input.path), platform, messages, dateOrder }];
  },
};
