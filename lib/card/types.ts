import type { ThemeId } from "@/lib/themes";

export const EXTRA_STATS = ["golden-hour", "love-streak", "word-cloud", "fastest-responder"] as const;
export type ExtraStat = (typeof EXTRA_STATS)[number];

export interface CardMessage {
  greeting: string;
  body: string;
  signOff: string;
}

/** Everything the customer chooses. The numbers come separately, from the chat. */
export interface CardDesign {
  theme: ThemeId;
  recipient: string;
  /** A data URL, so the photo stays on the device until the card is made. */
  photo?: string;
  /** The label at the top of the chat, such as "Your Birthday Stats". */
  pill: string;
  extras: ExtraStat[];
  message: CardMessage;
}

export const CARD_LIMITS = { recipient: 40, pill: 40, greeting: 60, body: 500, signOff: 60 };

/**
 * Panels are laid out at this width in CSS pixels and then scaled, so the preview and
 * the printed card always break lines in the same places.
 */
export const PANEL_WIDTH = 420;
