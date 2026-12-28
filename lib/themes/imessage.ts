import type { CardTheme } from "./types";

export const imessage: CardTheme = {
  id: "imessage",
  platform: "imessage",
  name: "iMessage",
  wallpaper: { background: "#ffffff" },
  header: {
    background: "#f7f7f8",
    text: "#0b0b0c",
    muted: "#6c6c72",
    icons: "#007aff",
    border: "#dcdce0",
    align: "center",
    subtitle: "",
    avatar: "linear-gradient(180deg, #a9b0bd, #7f8796)",
    avatarText: "#ffffff",
  },
  sent: {
    background: "#007aff",
    text: "#ffffff",
    muted: "#e2efff",
    accent: "#ffffff",
    track: "rgb(255 255 255 / 28%)",
  },
  received: {
    background: "#e9e9eb",
    text: "#0b0b0c",
    muted: "#5c5c62",
    accent: "#007aff",
    track: "#d1dcea",
  },
  bubble: { radius: 19, tail: "bottom", shadow: "none" },
  pill: { background: "transparent", text: "#6c6c72" },
  receipt: { kind: "text", label: "Read", color: "#6c6c72" },
  showTimes: false,
};
