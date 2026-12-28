const GROUPS = 16; // Keep in step with scripts/build-emoji.mjs.

const PART = String.raw`\p{Extended_Pictographic}(?:\p{Emoji_Modifier}|\ufe0f)?(?:[\u{e0020}-\u{e007e}]+\u{e007f})?`;
const EMOJI = new RegExp(
  String.raw`(\p{Regional_Indicator}{2}|[0-9#*]\ufe0f?\u20e3|${PART}(?:\u200d${PART})*)`,
  "gu",
);
/** These are emoji to Unicode, but people mean the plain symbol. */
const PLAIN_SYMBOLS = new Set(["©", "®", "™"]);

export interface TextPart {
  text: string;
  /** Set when this part is a single emoji. */
  emoji?: string;
}

/** Splits text into plain runs and single emoji, keeping joined emoji whole. */
export function splitEmoji(text: string): TextPart[] {
  return text
    .split(EMOJI)
    .map((part, i) =>
      i % 2 === 1 && !PLAIN_SYMBOLS.has(part) ? { text: part, emoji: emojiKey(part) } : { text: part },
    )
    .filter(({ text: part }) => part);
}

function emojiKey(emoji: string): string {
  return Array.from(emoji, (char) => (char.codePointAt(0) ?? 0).toString(16))
    .filter((code) => code !== "fe0f")
    .join("-");
}

const images = new Map<string, string>();
const groups = new Map<number, Promise<void>>();
const listeners = new Set<() => void>();
let version = 0;

function loadGroup(group: number): Promise<void> {
  const known = groups.get(group);
  if (known) return known;
  const loading = fetch(`/emoji/${group}.json`)
    .then((response) => {
      if (!response.ok) throw new Error("The emoji could not be loaded.");
      return response.json() as Promise<Record<string, string>>;
    })
    .then((drawings) => {
      for (const [key, svg] of Object.entries(drawings)) {
        images.set(key, `data:image/svg+xml,${encodeURIComponent(svg)}`);
      }
      version++;
      listeners.forEach((listener) => listener());
    });
  groups.set(group, loading);
  loading.catch(() => groups.delete(group));
  return loading;
}

/** Loads the drawings for every emoji in the text. Rejects if any cannot be loaded. */
export async function loadEmoji(text: string): Promise<void> {
  const needed = new Set(
    splitEmoji(text).flatMap(({ emoji }) => (emoji ? [Number.parseInt(emoji, 16) % GROUPS] : [])),
  );
  await Promise.all(Array.from(needed, loadGroup));
}

export const emojiImage = (key: string) => images.get(key);
export const emojiVersion = () => version;

export function subscribeToEmoji(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
