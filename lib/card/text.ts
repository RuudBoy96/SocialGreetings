import { splitEmoji } from "@/lib/emoji";

/**
 * Cleans text a person typed or pasted: one line, no hidden control characters or text
 * direction tricks, and never cut through the middle of an emoji. HTML needs no removing,
 * because the card only ever shows this as plain text.
 */
export function cleanLine(text: string, maxLength: number): string {
  const line = text
    .toWellFormed()
    .normalize("NFC")
    .replace(/[\s\p{Zl}\p{Zp}]+/gu, " ")
    .replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069\ufeff\ufffd]/gu, "")
    .trimStart();
  let result = "";
  for (const { text: part, emoji } of splitEmoji(line)) {
    for (const piece of emoji ? [part] : part) {
      if (result.length + piece.length > maxLength) return result;
      result += piece;
    }
  }
  return result;
}

/**
 * Cleans a card message. Line breaks stay, so a greeting, a note and a sign-off can
 * sit on separate lines, and blank lines are kept to one.
 */
export function cleanMessage(text: string, maxLength: number): string {
  const lines = text
    .toWellFormed()
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => cleanLine(line, maxLength).trimEnd());
  const joined = lines.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "");
  let result = "";
  for (const { text: part, emoji } of splitEmoji(joined)) {
    for (const piece of emoji ? [part] : part) {
      if (result.length + piece.length > maxLength) return result.trimEnd();
      result += piece;
    }
  }
  return result.trimEnd();
}
