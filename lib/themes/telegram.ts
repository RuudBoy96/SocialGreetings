import type { CardTheme } from "./types";

export const telegram: CardTheme = {
  id: "telegram",
  platform: "telegram",
  name: "Telegram",
  wallpaper: {
    background: "linear-gradient(150deg, #b9dfd9, #a5d0e2 55%, #c4e3cd)",
    doodles: "#8ebfc6",
  },
  header: {
    background: "#ffffff",
    text: "#10212b",
    muted: "#5b6f7b",
    icons: "#2f8fb3",
    border: "#dbe7ec",
    align: "left",
    subtitle: "last seen just now",
    avatar: "linear-gradient(160deg, #56c1c9, #2a8fa8)",
    avatarText: "#ffffff",
  },
  sent: {
    background: "#c9f0e6",
    text: "#0e2a2a",
    muted: "#3f6a68",
    accent: "#158a82",
    track: "#a5dccf",
  },
  received: {
    background: "#ffffff",
    text: "#10212b",
    muted: "#5b6f7b",
    accent: "#2387a8",
    track: "#dceef4",
  },
  bubble: { radius: 16, tail: "bottom", shadow: "0 1px 1px rgb(16 33 43 / 14%)" },
  pill: { background: "rgb(42 105 118 / 62%)", text: "#ffffff" },
  receipt: { kind: "ticks", color: "#158a82" },
  showTimes: true,
};
