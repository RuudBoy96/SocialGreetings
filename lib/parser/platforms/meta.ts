import { cleanSender, cleanText } from "../clean";
import { localClockTime } from "../clock";
import { asObjects, asString, isObject, type JsonObject } from "../json";
import type { ChatParser, Message, ParseHints, Platform } from "../types";

const NOTICES = [
  /^.{1,80} sent (?:an attachment|a (?:photo|video|link|gif|sticker|voice message|location))\.?$/i,
  /^reacted .{1,40} to (?:your|a) message\s*$/i,
  /^liked a message$/i,
  /^you are now connected on messenger/i,
  /^.{1,80} (?:changed the (?:theme|group photo)|set the (?:quick reaction|emoji)|set (?:the|your|his|her|their|own) nickname|named the group|turned on disappearing messages)\b.*$/i,
  /^(?:.{1,80} )?(?:missed your|missed a|started a|called you|joined the|ended the) (?:audio |video |voice )?(?:call|chat)\.?$/i,
  /^.{1,80} (?:called you|unsent a message)\.?$/i,
];

const latin1Bytes = /^[\u0000-\u00ff]*$/;
const utf8 = new TextDecoder("utf-8", { fatal: true });

/** Meta writes each UTF-8 byte as its own character. Undo that where it happened. */
export function repairEncoding(text: string): string {
  if (!/[\u0080-\u00ff]/.test(text) || !latin1Bytes.test(text)) return text;
  try {
    return utf8.decode(Uint8Array.from(text, (char) => char.charCodeAt(0)));
  } catch {
    return text;
  }
}

/** The encrypted chat download uses different field names from the main one. */
function isEncryptedChat(json: JsonObject): boolean {
  return "threadName" in json || asObjects(json.messages).some((m) => "senderName" in m);
}

function platformFor(path: string, json: JsonObject, hints: ParseHints): Platform {
  if (isEncryptedChat(json)) return "messenger";
  if (hints.platform === "instagram" || hints.platform === "messenger") return hints.platform;
  if (/instagram/i.test(path)) return "instagram";
  const likes = asObjects(json.messages).some((m) => m.content === "Liked a message");
  return likes ? "instagram" : "messenger";
}

function toMessage(raw: JsonObject, platform: Platform): Message | null {
  const encrypted = "senderName" in raw;
  if (raw.is_unsent === true || raw.isUnsent === true || "call_duration" in raw) return null;
  if (typeof raw.type === "string" && /^(?:call|subscribe|unsubscribe|placeholder)$/i.test(raw.type)) {
    return null;
  }
  const time = Number(encrypted ? raw.timestamp : raw.timestamp_ms);
  if (!Number.isFinite(time) || time <= 0) return null;
  const sender = cleanSender(repairEncoding(asString(encrypted ? raw.senderName : raw.sender_name)));
  const text = cleanText(repairEncoding(asString(encrypted ? raw.text : raw.content)), NOTICES);
  return sender && text ? { timestamp: localClockTime(time), sender, text, platform } : null;
}

function participantNames(json: JsonObject): string[] {
  const list = Array.isArray(json.participants) ? json.participants : [];
  return list
    .map((p) => cleanSender(repairEncoding(isObject(p) ? asString(p.name) : asString(p))))
    .filter(Boolean);
}

/**
 * One conversation can be split over message_1.json, message_2.json and so on, and
 * over the main and encrypted downloads. Two-person chats are matched by who is in them.
 */
function threadId(path: string, names: string[], platform: Platform): string {
  if (names.length === 2) return `${platform}:${[...names].sort().join("\u0000")}`;
  const folder = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
  return `${platform}:${/message_\d+\.json$/i.test(path) ? folder : path}`;
}

/** Reads Facebook Messenger and Instagram, which share an export format. */
export const metaParser: ChatParser = {
  matches(input) {
    return (
      input.kind === "json" &&
      isObject(input.json) &&
      Array.isArray(input.json.participants) &&
      Array.isArray(input.json.messages)
    );
  },
  parse(input, hints) {
    if (input.kind !== "json" || !isObject(input.json)) return [];
    const { path, json } = input;
    const platform = platformFor(path, json, hints);
    const names = participantNames(json);
    const title =
      repairEncoding(asString(json.title)) ||
      repairEncoding(asString(json.threadName)).replace(/_\d+$/, "") ||
      names.join(", ");
    const messages = asObjects(json.messages)
      .map((raw) => toMessage(raw, platform))
      .filter((message) => message !== null);
    return [{ id: threadId(path, names, platform), title, platform, messages }];
  },
};
