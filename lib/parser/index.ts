import { ChatError } from "./errors";
import { imessageParser } from "./platforms/imessage";
import { metaParser } from "./platforms/meta";
import { telegramParser } from "./platforms/telegram";
import { whatsappParser } from "./platforms/whatsapp";
import type { ChatParser, ParsedChat, ParseHints, ParserInput, SourceFile } from "./types";

/** Tried in order. To support another app, add its parser here. */
const PARSERS: ChatParser[] = [telegramParser, metaParser, imessageParser, whatsappParser];

function toInput({ path, text }: SourceFile): ParserInput {
  if (!/\.json$/i.test(path) && !/^\s*[{[]\s*["{\]}]/.test(text.slice(0, 200))) {
    return { kind: "text", path, text };
  }
  try {
    return { kind: "json", path, json: JSON.parse(text) as unknown };
  } catch {
    // The browser's own error quotes the file, so it must not be passed on.
    return { kind: "text", path, text };
  }
}

/** Joins the parts of one conversation and puts each chat in time order. */
function mergeParts(parts: ParsedChat[]): ParsedChat[] {
  const chats = new Map<string, ParsedChat>();
  for (const part of parts) {
    const existing = chats.get(part.id);
    if (existing) existing.messages = existing.messages.concat(part.messages);
    else chats.set(part.id, { ...part });
  }
  for (const chat of chats.values()) {
    chat.messages.sort((a, b) => a.timestamp - b.timestamp);
  }
  return [...chats.values()];
}

/** Turns export files into chats, with the longest chat first. */
export function parseSources(files: SourceFile[], hints: ParseHints = {}): ParsedChat[] {
  const parts: ParsedChat[] = [];
  let recognised = false;
  for (const file of files) {
    const input = toInput(file);
    const parser = PARSERS.find((candidate) => candidate.matches(input));
    if (!parser) continue;
    recognised = true;
    parts.push(...parser.parse(input, hints));
  }
  if (!recognised) throw new ChatError("unknown-format");
  const chats = mergeParts(parts).filter((chat) => chat.messages.length > 0);
  if (chats.length === 0) throw new ChatError("no-messages");
  return chats.sort((a, b) => b.messages.length - a.messages.length);
}
