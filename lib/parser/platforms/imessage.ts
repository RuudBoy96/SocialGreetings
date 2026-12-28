import { cleanSender, cleanText } from "../clean";
import { clockTime, to24Hour } from "../clock";
import type { ChatParser, Message } from "../types";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Jan 15, 2024  9:30:12 AM", with an optional comma or "at" after the year. */
const HEADER =
  /^([a-z]{3,9}) (\d{1,2}), (\d{4}),?(?: at)?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])m\b(.*)$/i;
const INLINE = /^ - (.+?): (.*)$/;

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
    return input.text.slice(0, 20_000).split(/\r?\n/).some((line) => HEADER.test(line));
  },
  parse(input) {
    if (input.kind !== "text") return [];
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
