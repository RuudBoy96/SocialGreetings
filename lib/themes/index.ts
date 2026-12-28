import { imessage } from "./imessage";
import { instagram, instagramDark } from "./instagram";
import { messenger } from "./messenger";
import { telegram } from "./telegram";
import type { CardTheme, ThemeId } from "./types";
import { whatsapp } from "./whatsapp";

export type { BubbleStyle, CardTheme, ThemeId } from "./types";

/** In the order they are offered to customers. */
export const THEMES: CardTheme[] = [
  whatsapp,
  messenger,
  instagram,
  instagramDark,
  telegram,
  imessage,
];

export function getTheme(id: ThemeId): CardTheme {
  return THEMES.find((theme) => theme.id === id) ?? whatsapp;
}
