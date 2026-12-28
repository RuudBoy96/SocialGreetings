import type { CardTheme } from "./types";

export const messenger: CardTheme = {
  id: "messenger",
  platform: "messenger",
  name: "Messenger",
  wallpaper: { background: "#ffffff" },
  header: {
    background: "#ffffff",
    text: "#050505",
    muted: "#65676b",
    icons: "#7a3cff",
    border: "#e4e6eb",
    align: "left",
    subtitle: "Active now",
    avatar: "linear-gradient(135deg, #0084ff, #a033ff)",
    avatarText: "#ffffff",
  },
  sent: {
    background: "linear-gradient(160deg, #0084ff, #a033ff)",
    text: "#ffffff",
    muted: "#e6e4ff",
    accent: "#ffffff",
    track: "rgb(255 255 255 / 26%)",
  },
  received: {
    background: "#f0f0f3",
    text: "#050505",
    muted: "#5f6165",
    accent: "#5b5bff",
    track: "#dcdcf2",
  },
  bubble: { radius: 20, tail: "none", shadow: "none" },
  pill: { background: "transparent", text: "#65676b" },
  receipt: { kind: "avatar", color: "#65676b" },
  showTimes: false,
};
