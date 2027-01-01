import { cleanSender, cleanText } from "../clean";
import { clockTime } from "../clock";
import { asObjects, asString, isObject, type JsonObject } from "../json";
import type { ChatParser, Message, ParsedChat } from "../types";

const DATE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/;

/** Text is a string, or a list mixing strings with formatted parts. */
function flattenText(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";
  return value
    .map((part) => {
      if (typeof part === "string") return part;
      if (!isObject(part) || part.type === "bot_command") return "";
      return asString(part.text);
    })
    .join("");
}

function toMessage(raw: JsonObject): Message | null {
  // Forwarded messages are someone else's words.
  if (raw.type !== "message" || "forwarded_from" in raw) return null;
  const date = DATE.exec(asString(raw.date));
  if (!date) return null;
  const [year, month, day, hour, minute, second] = date.slice(1).map(Number) as [
    number, number, number, number, number, number,
  ];
  const timestamp = clockTime(year, month, day, hour, minute, second);
  const sender = cleanSender(asString(raw.from));
  const text = cleanText(flattenText(raw.text));
  if (timestamp === null || !sender || !text) return null;
  return { timestamp, sender, text, platform: "telegram" };
}

function isChat(value: JsonObject): boolean {
  return Array.isArray(value.messages) && !("participants" in value) && ("type" in value || "id" in value);
}

/** Finds the single chat, or every chat in a full account export. */
function chatsIn(json: unknown): JsonObject[] {
  if (!isObject(json)) return [];
  if (isChat(json)) return [json];
  return isObject(json.chats) ? asObjects(json.chats.list).filter(isChat) : [];
}

export const telegramParser: ChatParser = {
  matches(input) {
    return input.kind === "json" && chatsIn(input.json).length > 0;
  },
  parse(input) {
    if (input.kind !== "json") return [];
    return chatsIn(input.json).map(
      (chat, index): ParsedChat => ({
        id: `telegram:${String(chat.id ?? index)}`,
        title: cleanSender(asString(chat.name)),
        platform: "telegram",
        messages: asObjects(chat.messages)
          .map(toMessage)
          .filter((message) => message !== null),
      }),
    );
  },
};
