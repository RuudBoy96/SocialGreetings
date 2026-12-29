import type { CardTheme } from "./types";

export const minimalBlue: CardTheme = {
  id: "minimal-blue",
  name: "Minimal Blue",
  wallpaper: { background: "#ffffff" },
  header: {
    background: "#f6f7f9",
    text: "#12151a",
    muted: "#666b73",
    icons: "#1a82f5",
    border: "#dfe2e7",
    align: "center",
    subtitle: "",
    avatar: "linear-gradient(180deg, #8fb8e8, #5a8fce)",
    avatarText: "#ffffff",
  },
  sent: {
    background: "#1a82f5",
    text: "#ffffff",
    muted: "#e8f2ff",
    accent: "#ffffff",
    track: "rgb(255 255 255 / 28%)",
  },
  received: {
    background: "#ebebed",
    text: "#12151a",
    muted: "#5b5f66",
    accent: "#176cca",
    track: "#d2dce8",
  },
  bubble: { radius: 18, tail: "bottom", shadow: "none" },
  pill: { background: "transparent", text: "#666b73" },
  receipt: { kind: "text", label: "Read", color: "#666b73" },
  showTimes: false,
};
