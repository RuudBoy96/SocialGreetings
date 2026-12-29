/**
 * Estimates text width without a browser, so layouts come out the same on the server,
 * on screen and in print. It leans wide: extra space looks fine, cut-off words do not.
 */
function characterWidth(char: string): number {
  if (/[iljtfrI.,:;'’!|()[\]]/.test(char)) return 0.4;
  if (/[mwMW@%—]/.test(char)) return 1;
  if (char === " ") return 0.28;
  if (/[A-Z0-9&#?]/.test(char)) return 0.76;
  if (/[\u0021-\u024f]/.test(char)) return 0.62;
  return /\p{M}|\u200d|\ufe0f/u.test(char) ? 0 : 1.3;
}

/** Closer widths for the chat font alone (Inter, medium weight), measured in browsers and rounded up. */
function chatCharacterWidth(char: string): number {
  if (/[ijlI ]/.test(char)) return 0.28;
  if (/[ftr.,:;'’!|()]/.test(char)) return 0.4;
  if (/[acekosvxyz]/.test(char)) return 0.6;
  if (/[a-z]/.test(char) && !/[mw]/.test(char)) return 0.63;
  return char === "m" ? 0.9 : char === "w" ? 0.85 : characterWidth(char);
}

type Measure = (text: string, size: number) => number;

const measureWith = (widthOf: (char: string) => number): Measure => (text, size) => {
  let width = 0;
  for (const char of text) width += widthOf(char);
  return width * size;
};

export const textWidth = measureWith(characterWidth);
export const chatTextWidth = measureWith(chatCharacterWidth);

export function countLines(text: string, size: number, maxWidth: number, measure = textWidth): number {
  let lines = 0;
  for (const paragraph of text.split("\n")) {
    let used = 0;
    lines++;
    for (const word of paragraph.split(" ")) {
      const width = measure(word, size);
      const space = used > 0 ? measure(" ", size) : 0;
      if (used > 0 && used + space + width > maxWidth) {
        lines++;
        used = 0;
      } else {
        used += space;
      }
      // A word longer than the line is broken up by the browser.
      lines += Math.max(0, Math.ceil(width / maxWidth) - 1);
      used += width > maxWidth ? width % maxWidth : width;
    }
  }
  return lines;
}
