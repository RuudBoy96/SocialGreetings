import type { Platform } from "@/lib/parser/types";

import { classicGreen } from "./classic-green";
import { darkMode } from "./dark-mode";
import { minimalBlue } from "./minimal-blue";
import { modernGradient } from "./modern-gradient";
import { softTeal } from "./soft-teal";
import type { CardTheme, ThemeId } from "./types";

export type { BubbleStyle, CardTheme, ThemeId } from "./types";

/** In the order they are offered to customers. */
export const THEMES: CardTheme[] = [classicGreen, modernGradient, minimalBlue, softTeal, darkMode];

/** The style a card starts with, depending on where the chat came from. */
export const STARTING_THEME: Record<Platform, ThemeId> = {
  whatsapp: "classic-green",
  messenger: "modern-gradient",
  instagram: "dark-mode",
  telegram: "soft-teal",
  imessage: "minimal-blue",
};

export function getTheme(id: ThemeId): CardTheme {
  return THEMES.find((theme) => theme.id === id) ?? classicGreen;
}
