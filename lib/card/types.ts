import type { ThemeId } from "@/lib/themes";

export const EXTRA_STATS = ["golden-hour", "love-streak", "word-cloud", "fastest-responder"] as const;
export type ExtraStat = (typeof EXTRA_STATS)[number];

export interface CardMessage {
  greeting: string;
  body: string;
  signOff: string;
}

/** What the front of the card shows. */
export type CardFront = "stats" | "love-collage";

/** What a paid inside left page can show. */
export const INSIDE_PRINTS = ["love-collage", "stats", "extra-stats"] as const;
export type InsidePrint = (typeof INSIDE_PRINTS)[number];

export interface CollageBubble {
  id: string;
  text: string;
  /** Position in `ChatStats.people`. */
  person: number;
  /** The day this was first said, as YYYY-MM-DD. Left out for a bubble the person wrote. */
  date?: string;
}

export type CollageDensity = "minimal" | "balanced" | "full";

/** Everything the customer chooses. The numbers come separately, from the chat. */
export interface CardDesign {
  theme: ThemeId;
  front: CardFront;
  collage: { density: CollageDensity; bubbles: CollageBubble[] };
  /** A paid extra. Null leaves the inside left page blank. */
  inside: InsidePrint | null;
  recipient: string;
  /** Which person in the chat gets the card. Their bubbles are on the left. */
  recipientPerson: number;
  /** A cropped data URL, kept in memory. It leaves the device only as part of the finished card. */
  photo?: string;
  /** The label at the top of the chat, such as "Your Birthday Stats". */
  pill: string;
  extras: ExtraStat[];
  message: CardMessage;
}

export const DEFAULT_PILLS: Record<CardFront, string> = {
  stats: "Your Birthday Stats",
  "love-collage": "Things We Love",
};

export const CARD_LIMITS = { recipient: 40, pill: 40, greeting: 60, body: 500, signOff: 60, bubble: 60 };

/**
 * Panels are laid out at this width in CSS pixels and then scaled, so the preview and
 * the printed card always break lines in the same places.
 */
export const PANEL_WIDTH = 420;
