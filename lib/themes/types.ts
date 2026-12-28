import type { Platform } from "@/lib/parser/types";

export type ThemeId = Platform | "instagram-dark";

export interface BubbleStyle {
  background: string;
  text: string;
  /** Smaller supporting text. */
  muted: string;
  /** Chart bars and highlighted numbers. */
  accent: string;
  /** The empty part of a chart, and the space behind a word cloud. */
  track: string;
}

/** Everything that makes a card look like one messaging app. */
export interface CardTheme {
  id: ThemeId;
  platform: Platform;
  name: string;
  /** A CSS background, with an optional colour for the doodles drawn on top. */
  wallpaper: { background: string; doodles?: string };
  header: {
    background: string;
    text: string;
    muted: string;
    icons: string;
    border: string;
    align: "left" | "center";
    subtitle: string;
    avatar: string;
    avatarText: string;
  };
  sent: BubbleStyle;
  received: BubbleStyle;
  bubble: {
    radius: number;
    tail: "top" | "bottom" | "none";
    shadow: string;
  };
  pill: { background: string; text: string };
  /** How the app shows that a message was read. */
  receipt: { kind: "ticks" | "avatar"; color: string } | { kind: "text"; label: string; color: string };
  /** Set to false for apps that do not print the time inside each bubble. */
  showTimes: boolean;
}
