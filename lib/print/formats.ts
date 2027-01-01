export type PanelSide = "back" | "front" | "inside-left" | "inside-right";

/** Whole pixels at 300 DPI, measured from the top left of the sheet. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PanelPlacement {
  side: PanelSide;
  /** The full area to fill with colour, including bleed. */
  bleed: Box;
  /** The part that is left after cutting and folding. */
  trim: Box;
}

export interface Sheet {
  width: number;
  height: number;
  panels: PanelPlacement[];
}

export interface CardFormat {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  /** Keep words and faces at least this far inside the trim. */
  safeMarginMm: number;
  /** Each sheet becomes one image, or one page of a PDF. */
  sheets: Sheet[];
}

export const DPI = 300;

export function mmToPx(mm: number): number {
  return Math.round((mm / 25.4) * DPI);
}

/** Two panels side by side with bleed around the outside and none at the fold. */
function spread(
  sides: [PanelSide, PanelSide],
  x: [start: number, trimStart: number, fold: number, trimEnd: number, end: number],
  y: [trimStart: number, trimEnd: number, end: number],
): PanelPlacement[] {
  const [start, trimStart, fold, trimEnd, end] = x;
  const [top, bottom, height] = y;
  const panel = (side: PanelSide, from: number, to: number, trimFrom: number, trimTo: number) => ({
    side,
    bleed: { x: from, y: 0, width: to - from, height },
    trim: { x: trimFrom, y: top, width: trimTo - trimFrom, height: bottom - top },
  });
  return [
    panel(sides[0], start, fold, trimStart, fold),
    panel(sides[1], fold, end, fold, trimEnd),
  ];
}

/**
 * Prodigi's GLOBAL-GRE-MOH-7X5-DIR takes one image holding all four panels. The size
 * is from its API and the cut and fold lines are from its 7x5in portrait template.
 */
export const PRODIGI_7X5: CardFormat = {
  id: "prodigi-7x5",
  name: "7 x 5in",
  widthMm: 127,
  heightMm: 177.8,
  safeMarginMm: 2.6,
  sheets: [
    {
      width: 6118,
      height: 2161,
      panels: [
        ...spread(["back", "front"], [0, 34, 1529, 3023, 3058], [34, 2126, 2161]),
        ...spread(["inside-left", "inside-right"], [3058, 3093, 4587, 6082, 6118], [34, 2126, 2161]),
      ],
    },
  ],
};

function foldedFormat(id: string, name: string, widthMm: number, heightMm: number): CardFormat {
  const bleed = mmToPx(3);
  const [width, height] = [mmToPx(widthMm), mmToPx(heightMm)];
  const x: [number, number, number, number, number] = [
    0, bleed, bleed + width, bleed + width * 2, bleed * 2 + width * 2,
  ];
  const y: [number, number, number] = [bleed, bleed + height, bleed * 2 + height];
  const sheet = (sides: [PanelSide, PanelSide]): Sheet => ({
    width: x[4],
    height: y[2],
    panels: spread(sides, x, y),
  });
  return {
    id,
    name,
    widthMm,
    heightMm,
    safeMarginMm: 5,
    sheets: [sheet(["back", "front"]), sheet(["inside-left", "inside-right"])],
  };
}

/** A5 folded, as an outside sheet and an inside sheet with 3mm bleed. */
export const A5_FOLDED = foldedFormat("a5", "A5", 148, 210);

/** The same card as separate pages with no bleed, for the PDF keepsake. */
export function asPages(format: CardFormat): CardFormat {
  const width = mmToPx(format.widthMm);
  const height = mmToPx(format.heightMm);
  const box: Box = { x: 0, y: 0, width, height };
  const sides: PanelSide[] = ["front", "inside-left", "inside-right", "back"];
  return {
    ...format,
    id: `${format.id}-pages`,
    sheets: sides.map((side) => ({ width, height, panels: [{ side, bleed: box, trim: box }] })),
  };
}

/** The area a cutter keeps: the smallest box around every panel's trim. */
export function sheetTrim({ panels }: Sheet): Box {
  const x = Math.min(...panels.map(({ trim }) => trim.x));
  const y = Math.min(...panels.map(({ trim }) => trim.y));
  return {
    x,
    y,
    width: Math.max(...panels.map(({ trim }) => trim.x + trim.width)) - x,
    height: Math.max(...panels.map(({ trim }) => trim.y + trim.height)) - y,
  };
}
