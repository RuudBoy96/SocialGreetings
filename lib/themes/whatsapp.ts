import type { CardTheme } from "./types";

export const whatsapp: CardTheme = {
  id: "whatsapp",
  platform: "whatsapp",
  name: "WhatsApp",
  wallpaper: { background: "#ece5dd", doodles: "#d6cbbd" },
  header: {
    background: "#075e54",
    text: "#ffffff",
    muted: "#cfe5e1",
    icons: "#ffffff",
    border: "transparent",
    align: "left",
    subtitle: "online",
    avatar: "#d9e6e3",
    avatarText: "#075e54",
  },
  sent: {
    background: "#dcf8c6",
    text: "#111b21",
    muted: "#52665a",
    accent: "#128c7e",
    track: "#c3e8ab",
  },
  received: {
    background: "#ffffff",
    text: "#111b21",
    muted: "#5f6b72",
    accent: "#128c7e",
    track: "#e6f3f0",
  },
  bubble: { radius: 10, tail: "top", shadow: "0 1px 1px rgb(11 20 26 / 16%)" },
  pill: { background: "#ffffff", text: "#54656f" },
  receipt: { kind: "ticks", color: "#34b7f1" },
  showTimes: true,
};
