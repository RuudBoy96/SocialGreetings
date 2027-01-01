import { type CardFront, EXTRA_STATS, type ExtraStat, type InsidePrint } from "@/lib/card/types";

/** Every price in the shop, in pence. Checkout must work out totals from here, never from the browser. */
export const PRICES = {
  /** Includes UK delivery. The front is Love messages or Love stats. The inside left page is blank. */
  base: 799,
  /** Printing the inside left page. The content is included in this one charge. */
  insidePrint: 249,
  /** Express postage on top of the delivery already in the base price. */
  express: 299,
};

export const INSIDE_PRINT_NAMES: Record<InsidePrint, string> = {
  "love-collage": "Love messages inside",
  stats: "Love stats inside",
  "extra-stats": "Extra stats inside",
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

/** The choices that change the price. Extra stats are chosen on the card, but they do not change the price. */
export interface PricedOptions {
  front: CardFront;
  inside: InsidePrint | null;
  extras: ExtraStat[];
  express?: boolean;
}

export interface PriceLine {
  id: string;
  name: string;
  pence: number;
}

/** Extra stat bubbles print only when the paid inside page is the extra stats. */
export const activeExtras = (options: Pick<PricedOptions, "inside" | "extras">): ExtraStat[] =>
  options.inside === "extra-stats" ? EXTRA_STATS.filter((extra) => options.extras.includes(extra)) : [];

export function priceCard(options: PricedOptions): { lines: PriceLine[]; total: number } {
  const lines: PriceLine[] = [{ id: "base", name: "Card with UK delivery", pence: PRICES.base }];
  if (options.inside) {
    lines.push({ id: "inside", name: INSIDE_PRINT_NAMES[options.inside], pence: PRICES.insidePrint });
  }
  if (options.express) {
    lines.push({ id: "express", name: UPGRADE_NAMES.express, pence: PRICES.express });
  }
  return { lines, total: lines.reduce((sum, { pence }) => sum + pence, 0) };
}

export const formatPrice = (pence: number) => `£${(pence / 100).toFixed(2)}`;
