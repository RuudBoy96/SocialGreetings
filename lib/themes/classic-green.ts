import type { CardTheme } from "./types";

export const classicGreen: CardTheme = {
  id: "classic-green",
  name: "Classic Green",
  wallpaper: { background: "#efe9e1", doodles: "#d9cfc1" },
  header: {
    background: "#2f6650",
    text: "#ffffff",
    muted: "#d5e6dc",
    icons: "#ffffff",
    border: "transparent",
    align: "left",
    subtitle: "online",
    avatar: "#dcebe0",
    avatarText: "#2f6650",
  },
  sent: {
    background: "#dcf4d2",
    text: "#1c2a22",
    muted: "#536a5a",
    accent: "#2a7152",
    track: "#c2e2b7",
  },
  received: {
    background: "#ffffff",
    text: "#1c2a22",
    muted: "#626b66",
    accent: "#2a7152",
    track: "#e6f1ea",
  },
  bubble: { radius: 13, tail: "top", shadow: "0 1px 1px rgb(40 32 22 / 15%)" },
  pill: { background: "#ffffff", text: "#5b625e" },
  receipt: { kind: "ticks", color: "#4a9fd8" },
  showTimes: true,
};
