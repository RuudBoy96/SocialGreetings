import type { Choice } from "@/components/choices";
import type { CardFront, CollageDensity, InsidePrint } from "@/lib/card/types";
import { type ThemeId, THEMES } from "@/lib/themes";

export const FRONT_CHOICES: Choice<CardFront>[] = [
  { value: "love-collage", label: "Love messages" },
  { value: "stats", label: "Love stats" },
];

export const INSIDE_CHOICES: Choice<InsidePrint | "none">[] = [
  { value: "none", label: "Leave blank" },
  { value: "love-collage", label: "Love messages" },
  { value: "stats", label: "Love stats" },
  { value: "extra-stats", label: "Extra stats" },
];

export const THEME_CHOICES: Choice<ThemeId>[] = THEMES.map(({ id, name, sent }) => ({
  value: id,
  label: name,
  swatch: sent.background,
}));

export const DENSITY_CHOICES: Choice<CollageDensity>[] = [
  { value: "minimal", label: "Minimal" },
  { value: "balanced", label: "Balanced" },
  { value: "full", label: "Full" },
];

export const FIELD =
  "h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
