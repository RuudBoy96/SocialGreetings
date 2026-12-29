import { type CardFront, EXTRA_STATS, type ExtraStat } from "@/lib/card/types";

/** Every price in the shop, in pence. Checkout must work out totals from here, never from the browser. */
export const PRICES = {
  /** Includes UK delivery. */
  base: 799,
  /** Each extra stat bubble. */
  extraStat: 199,
  /** The four included stats on the inside left page, when the front is the collage. */
  insideStatsPage: 249,
};

const EXTRA_STAT_NAMES: Record<ExtraStat, string> = {
  "golden-hour": "Golden hour",
  "love-streak": "Longest “love” streak",
  "word-cloud": "Heart-shaped word cloud",
  "fastest-responder": "Fastest replier",
};

/** The choices that change the price. This is all that checkout needs to be sent. */
export interface PricedOptions {
  front: CardFront;
  insideStatsPage: boolean;
  extras: ExtraStat[];
}

export interface PriceLine {
  id: string;
  name: string;
  pence: number;
}

/** The stats are already on the front of a stats card, so the page is only sold with the collage. */
export const hasInsideStatsPage = ({ front, insideStatsPage }: Omit<PricedOptions, "extras">) =>
  front === "love-collage" && insideStatsPage;

/** The stats page fills the inside left page, so extra stat bubbles cannot go there too. */
export const activeExtras = (options: PricedOptions): ExtraStat[] =>
  hasInsideStatsPage(options) ? [] : EXTRA_STATS.filter((extra) => options.extras.includes(extra));

export function priceCard(options: PricedOptions): { lines: PriceLine[]; total: number } {
  const lines: PriceLine[] = [{ id: "base", name: "Card with UK delivery", pence: PRICES.base }];
  if (hasInsideStatsPage(options)) {
    lines.push({ id: "insideStatsPage", name: "Love Stats page inside", pence: PRICES.insideStatsPage });
  }
  for (const extra of activeExtras(options)) {
    lines.push({ id: extra, name: EXTRA_STAT_NAMES[extra], pence: PRICES.extraStat });
  }
  return { lines, total: lines.reduce((sum, { pence }) => sum + pence, 0) };
}

export const formatPrice = (pence: number) => `£${(pence / 100).toFixed(2)}`;
