/** Theme names are our own. Never use a messaging app's name, logo or exact colours. */
export type ThemeId = "classic-green" | "modern-gradient" | "minimal-blue" | "soft-teal" | "dark-mode";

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

/** Everything that gives a card its chat-inspired look. */
export interface CardTheme {
  id: ThemeId;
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
  /** How the card shows that a message was read. */
  receipt: { kind: "ticks" | "avatar"; color: string } | { kind: "text"; label: string; color: string };
  /** Shows a time inside each bubble. */
  showTimes: boolean;
}
