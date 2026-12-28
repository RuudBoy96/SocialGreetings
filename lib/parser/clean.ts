/** Direction marks and similar invisible characters. Emoji joiners are kept. */
const INVISIBLE = /[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

const URL = /(?:\bhttps?:\/\/|\bwww\.)\S+/gi;

/** Placeholders that can sit next to real text, such as a photo caption. */
const INLINE_PLACEHOLDERS = [
  /<attached: [^>\n]{0,300}>/gi,
  /^.*\(file attached\)$/gim,
  /^<media omitted>$/gim,
  /<this message was edited>$/i,
];

/** Messages that an app wrote, not a person. Each must match the whole message. */
const NOTICES = [
  // Placeholders in every language: <Media omitted>, <Multimedia omitido>.
  /^<[^<>\n]{3,60}>$/,
  /^(?:.* )?(?:image|video|audio|sticker|gif|document|video note|contact card) omitted$/i,
  /^(?:this message was deleted|you deleted this message)(?: by admin.*)?\.?$/i,
  /^null$/,
  /^(?:missed |silenced )?(?:group )?(?:voice|video) call(?:[.,]\s*(?:\d|click|tap|no answer|answered|ended).*)?$/i,
  /^(?:live )?location(?: shared)?(?::.*)?$/i,
  /^poll:\n/i,
  /^messages and calls are end-to-end encrypted/i,
  /^waiting for this message\b/i,
  /^this message can['’]t be displayed here/i,
  /^you received a view once message/i,
];

export function stripInvisible(text: string): string {
  return text.replace(INVISIBLE, "");
}

export function cleanSender(name: string): string {
  return stripInvisible(name)
    .replace(/^~\s*/, "")
    .replace(/\s+/g, " ")
    .trim()
    .normalize("NFC");
}

/** Returns what the person wrote, or an empty string if nothing is left. */
export function cleanText(raw: string, extraNotices: RegExp[] = []): string {
  // Runs of spaces are shortened first, so no later pattern can be slowed down by them.
  let text = stripInvisible(raw)
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n[\n ]*\n/g, "\n\n")
    .trim();
  for (const pattern of INLINE_PLACEHOLDERS) text = text.replace(pattern, "");
  text = text.trim();
  if (NOTICES.some((p) => p.test(text)) || extraNotices.some((p) => p.test(text))) {
    return "";
  }
  return text
    .replace(URL, "")
    .replace(/ {2,}/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .trim()
    .normalize("NFC");
}
