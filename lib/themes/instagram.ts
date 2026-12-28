import type { CardTheme } from "./types";

const SUNSET = "linear-gradient(135deg, #feda75, #fa7e1e 28%, #d62976 60%, #962fbf)";
const VIOLET = "linear-gradient(160deg, #a626c9, #5b51f0)";

export const instagram: CardTheme = {
  id: "instagram",
  platform: "instagram",
  name: "Instagram",
  wallpaper: { background: "linear-gradient(170deg, #ffffff 40%, #fdf1f6)" },
  header: {
    background: "#ffffff",
    text: "#0f0f10",
    muted: "#6b6b70",
    icons: "#0f0f10",
    border: "#ececef",
    align: "left",
    subtitle: "Active now",
    avatar: SUNSET,
    avatarText: "#ffffff",
  },
  sent: {
    background: VIOLET,
    text: "#ffffff",
    muted: "#eedffc",
    accent: "#ffffff",
    track: "rgb(255 255 255 / 26%)",
  },
  received: {
    background: "#efeff2",
    text: "#0f0f10",
    muted: "#606066",
    accent: "#c2257c",
    track: "#f3d9e7",
  },
  bubble: { radius: 20, tail: "none", shadow: "none" },
  pill: { background: "transparent", text: "#6b6b70" },
  receipt: { kind: "text", label: "Seen", color: "#6b6b70" },
  showTimes: false,
};

export const instagramDark: CardTheme = {
  ...instagram,
  id: "instagram-dark",
  name: "Instagram dark",
  wallpaper: { background: "linear-gradient(170deg, #0c0d10 40%, #1f1024)" },
  header: {
    ...instagram.header,
    background: "#0c0d10",
    text: "#f7f7f8",
    muted: "#a9abb2",
    icons: "#f7f7f8",
    border: "#24262c",
  },
  received: {
    background: "#262830",
    text: "#f7f7f8",
    muted: "#b4b6bf",
    accent: "#f56aa8",
    track: "#3d3340",
  },
  pill: { background: "transparent", text: "#a9abb2" },
  receipt: { kind: "text", label: "Seen", color: "#a9abb2" },
};
