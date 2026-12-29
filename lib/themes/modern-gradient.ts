import type { CardTheme } from "./types";

const GRADIENT = "linear-gradient(160deg, #1a73f8, #8f3af7)";

export const modernGradient: CardTheme = {
  id: "modern-gradient",
  name: "Modern Gradient",
  wallpaper: { background: "#ffffff" },
  header: {
    background: "#ffffff",
    text: "#15131c",
    muted: "#66646f",
    icons: "#6a4cf0",
    border: "#e7e5ee",
    align: "left",
    subtitle: "online",
    avatar: GRADIENT,
    avatarText: "#ffffff",
  },
  sent: {
    background: GRADIENT,
    text: "#ffffff",
    muted: "#eae7ff",
    accent: "#ffffff",
    track: "rgb(255 255 255 / 26%)",
  },
  received: {
    background: "#f1f0f4",
    text: "#15131c",
    muted: "#605e69",
    accent: "#5a50e4",
    track: "#dcdaf1",
  },
  bubble: { radius: 20, tail: "none", shadow: "none" },
  pill: { background: "transparent", text: "#66646f" },
  receipt: { kind: "avatar", color: "#66646f" },
  showTimes: false,
};
