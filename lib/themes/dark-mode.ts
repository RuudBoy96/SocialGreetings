import type { CardTheme } from "./types";

export const darkMode: CardTheme = {
  id: "dark-mode",
  name: "Dark Mode",
  wallpaper: { background: "linear-gradient(170deg, #14161b 45%, #1d1b2b)" },
  header: {
    background: "#14161b",
    text: "#f6f5f3",
    muted: "#adaeb5",
    icons: "#f6f5f3",
    border: "#2a2d35",
    align: "left",
    subtitle: "online",
    avatar: "linear-gradient(135deg, #7d68e8, #d98aa6)",
    avatarText: "#ffffff",
  },
  sent: {
    background: "linear-gradient(160deg, #7a45e6, #4a5be6)",
    text: "#ffffff",
    muted: "#e7e2fb",
    accent: "#ffffff",
    track: "rgb(255 255 255 / 26%)",
  },
  received: {
    background: "#2a2d35",
    text: "#f6f5f3",
    muted: "#b7b8bf",
    accent: "#f0a08c",
    track: "#443b3e",
  },
  bubble: { radius: 20, tail: "none", shadow: "none" },
  pill: { background: "transparent", text: "#adaeb5" },
  receipt: { kind: "text", label: "Seen", color: "#adaeb5" },
  showTimes: false,
};
