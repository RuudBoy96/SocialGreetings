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
