import { type CardFront, EXTRA_STATS, type ExtraStat } from "@/lib/card/types";

/** Every price in the shop, in pence. Checkout must work out totals from here, never from the browser. */
export const PRICES = {
  /** Includes UK delivery. */
  base: 799,
  /** Each extra stat bubble. */
  extraStat: 199,
  /** The love stats on the inside left page, when the front is the collage. */
  insideStatsPage: 249,
  /** Express postage on top of the delivery already in the base price. */
  express: 299,
};

export const PHYSICAL_UPGRADES = ["express", "heavy-stock", "coloured-envelope"] as const;
export type PhysicalUpgrade = (typeof PHYSICAL_UPGRADES)[number];

export const UPGRADE_NAMES: Record<PhysicalUpgrade, string> = {
  express: "Express delivery",
  "heavy-stock": "Heavier card",
  "coloured-envelope": "Coloured envelope",
};

/** Null means the upgrade can be shown, but it is not on sale until a price is set. */
export const UPGRADE_PRICES: Record<PhysicalUpgrade, number | null> = {
  express: PRICES.express,
  "heavy-stock": null,
  "coloured-envelope": null,
};

export const PRINT_PROVIDERS = ["mock", "prodigi", "printful", "papello", "stannp"] as const;
export type PrintProvider = (typeof PRINT_PROVIDERS)[number];

/** Prodigi has no heavier stock or coloured envelope for this card. The other partners are not connected yet. */
export const PROVIDER_UPGRADES: Record<PrintProvider, readonly PhysicalUpgrade[]> = {
  mock: PHYSICAL_UPGRADES,
  prodigi: ["express"],
  printful: [],
  papello: [],
  stannp: [],
};

export const EXTRA_STAT_NAMES: Record<ExtraStat, string> = {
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
  express?: boolean;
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
  if (options.express) {
    lines.push({ id: "express", name: UPGRADE_NAMES.express, pence: PRICES.express });
  }
  return { lines, total: lines.reduce((sum, { pence }) => sum + pence, 0) };
}

export const formatPrice = (pence: number) => `£${(pence / 100).toFixed(2)}`;
