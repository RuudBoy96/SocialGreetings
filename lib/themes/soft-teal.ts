import type { CardTheme } from "./types";

export const softTeal: CardTheme = {
  id: "soft-teal",
  name: "Soft Teal",
  wallpaper: { background: "linear-gradient(165deg, #d3e8e3, #bfdcdd)", doodles: "#a5cac9" },
  header: {
    background: "#ffffff",
    text: "#142a2c",
    muted: "#587073",
    icons: "#2c8582",
    border: "#d8e6e5",
    align: "left",
    subtitle: "online",
    avatar: "linear-gradient(160deg, #6cc0b6, #2f8a88)",
    avatarText: "#ffffff",
  },
  sent: {
    background: "#c9ece2",
    text: "#142a2c",
    muted: "#44696a",
    accent: "#176b67",
    track: "#a8d8cb",
  },
  received: {
    background: "#ffffff",
    text: "#142a2c",
    muted: "#587073",
    accent: "#176b67",
    track: "#dbeeea",
  },
  bubble: { radius: 16, tail: "bottom", shadow: "0 1px 1px rgb(20 42 44 / 14%)" },
  pill: { background: "rgb(38 100 101 / 66%)", text: "#ffffff" },
  receipt: { kind: "ticks", color: "#176b67" },
  showTimes: true,
};
