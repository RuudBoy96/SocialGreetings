import { countLines } from "./measure";
import type { CardMessage } from "./types";

const SIZES = [25, 22, 20, 18, 16, 14, 12.5];

export const MESSAGE_AREA = { width: 332, height: 476 };
export const MESSAGE_LINE_HEIGHT = 1.45;
export const MESSAGE_GAP = 20;

export interface MessageSizes {
  body: number;
  greeting: number;
  signOff: number;
  /** False when the text is too long to print, even at the smallest size. */
  fits: boolean;
}

/** Finds the largest type that fits the message on the page. */
export function fitMessage({ greeting, body, signOff }: CardMessage): MessageSizes {
  const { width, height } = MESSAGE_AREA;
  const sizesFor = (size: number) => ({
    body: size,
    greeting: Math.min(34, size * 1.45),
    signOff: Math.min(26, size * 1.15),
  });
  for (const size of SIZES) {
    const sizes = sizesFor(size);
    const parts = [
      [greeting, sizes.greeting],
      [body, sizes.body],
      [signOff, sizes.signOff],
    ] as const;
    const used = parts
      .filter(([text]) => text.trim())
      .reduce(
        (sum, [text, fontSize]) =>
          sum + countLines(text, fontSize, width) * fontSize * MESSAGE_LINE_HEIGHT + MESSAGE_GAP,
        -MESSAGE_GAP,
      );
    if (used <= height) return { ...sizes, fits: true };
  }
  return { ...sizesFor(SIZES.at(-1) ?? 12.5), fits: false };
}
