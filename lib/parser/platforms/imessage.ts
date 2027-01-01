import { cleanSender, cleanText } from "../clean";
import { clockTime, to24Hour } from "../clock";
import type { ChatParser, Message } from "../types";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Jan 15, 2024  9:30:12 AM", with an optional comma or "at" after the year. */
const HEADER =
  /^([a-z]{3,9}) (\d{1,2}), (\d{4}),?(?: at)?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])m\b(.*)$/i;
const INLINE = /^ - (.+?): (.*)$/;
/** The one-line text file TextPort publishes: [2026-03-03 18:02] Name (+1 555-010-0142): message */
const TEXTPORT = /^\[(\d{4})-(\d{2})-(\d{2}) (\d{1,2}):(\d{2})(?::(\d{2}))?\]\s+(.+?):\s?(.*)$/;
const TEXTPORT_SKIP = /^\[(?:Attachment|No Text|Attached: [^\]]+)\]$/i;

/** Lines that imessage-exporter adds around what the person wrote. */
const EXPORTER_LINES = [
  /^this message responded to an earlier message/i,
  /^this message was deleted from the conversation/i,
  /^sent with [\w ]+$/i,
  /^(?:started|stopped) sharing location!$/i,
  /^edited .+ later: /i,
  /^(?:sharePlay message|facetime|ended|call ended)$/i,
  /^(?:\/|~\/|attachments\/).*\.\w{2,5}$/i,
];

export const imessageParser: ChatParser = {
  matches(input) {
    if (input.kind !== "text") return false;
    const lines = input.text.slice(0, 20_000).split(/\r?\n/);
    return lines.some((line) => HEADER.test(line) || TEXTPORT.test(line));
  },
  parse(input) {
    if (input.kind !== "text") return [];
    if (input.text.split(/\r?\n/).some((line) => TEXTPORT.test(line))) return parseTextPort(input.path, input.text);
    const messages: Message[] = [];
    let current: { time: number; sender: string | null; lines: string[] } | null = null;
    let inReactions = false;

    const finish = () => {
      if (!current?.sender) return;
      const sender = cleanSender(current.sender);
      const text = cleanText(
        current.lines.filter((line) => !EXPORTER_LINES.some((p) => p.test(line))).join("\n"),
      );
      if (sender && text) {
        messages.push({ timestamp: current.time, sender, text, platform: "imessage" });
      }
    };

    for (const line of input.text.replace(/^\ufeff/, "").split(/\r?\n/)) {
      const match = HEADER.exec(line);
      const month = match ? MONTHS.indexOf((match[1] ?? "").slice(0, 3).toLowerCase()) : -1;
      const time =
        match && month >= 0
          ? clockTime(
              Number(match[3]),
              month + 1,
              Number(match[2]),
              to24Hour(Number(match[4]), match[7]),
              Number(match[5]),
              Number(match[6] ?? 0),
            )
          : null;
      if (match && time !== null) {
        finish();
        inReactions = false;
        const rest = match[8] ?? "";
        const inline = INLINE.exec(rest);
        if (inline) current = { time, sender: inline[1] ?? "", lines: [inline[2] ?? ""] };
        else if (/^\s*(?:\(.*\))?\s*$/.test(rest)) current = { time, sender: null, lines: [] };
        else current = null; // An announcement, such as a renamed conversation.
        continue;
      }
      if (!current) continue;
      // Threaded replies are indented here and repeated later at the top level.
      if (/^ {4}/.test(line)) continue;
      if (/^tapbacks:$/i.test(line.trim())) inReactions = true;
      if (inReactions) continue;
      if (current.sender === null) current.sender = line;
      else current.lines.push(line);
    }
    finish();
    return [{ id: input.path, title: "", platform: "imessage", messages }];
  },
};

function parseTextPort(path: string, text: string) {
  const messages: Message[] = [];
  for (const line of text.replace(/^\ufeff/, "").split(/\r?\n/)) {
    const match = TEXTPORT.exec(line);
    if (!match) continue;
    const time = clockTime(
      Number(match[1]),
      Number(match[2]),
      Number(match[3]),
      Number(match[4]),
      Number(match[5]),
      Number(match[6] ?? 0),
    );
    const sender = cleanSender((match[7] ?? "").replace(/\s+\([^)]*\)$/, ""));
    const body = (match[8] ?? "").trim();
    if (time === null || !sender || !body || TEXTPORT_SKIP.test(body)) continue;
    const cleaned = cleanText(body);
    if (cleaned) messages.push({ timestamp: time, sender, text: cleaned, platform: "imessage" });
  }
  return [{ id: path, title: "", platform: "imessage" as const, messages }];
}
