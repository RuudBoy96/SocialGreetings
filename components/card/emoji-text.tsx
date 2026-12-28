"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";

import { emojiImage, emojiVersion, loadEmoji, splitEmoji, subscribeToEmoji } from "@/lib/emoji";

const box = { display: "inline-block", width: "1.2em", height: "1.2em", verticalAlign: "-0.24em" } as const;

/**
 * Shows emoji as drawings, because each device has its own set and none of them would
 * match the printed card.
 */
export function EmojiText({ children: text }: { children: string }) {
  const parts = useMemo(() => splitEmoji(text), [text]);
  useSyncExternalStore(subscribeToEmoji, emojiVersion, () => 0);
  useEffect(() => {
    // If this fails, the device's own emoji stay on screen. The print export checks again.
    loadEmoji(text).catch(() => undefined);
  }, [text]);

  return parts.map(({ text: part, emoji }, i) => {
    if (!emoji) return part;
    const image = emojiImage(emoji);
    return image ? (
      // eslint-disable-next-line @next/next/no-img-element -- a data URL that must also render in the print export
      <img key={i} src={image} alt={part} style={{ ...box, margin: "0 0.05em" }} />
    ) : (
      <span key={i} style={{ ...box, margin: "0 0.05em", lineHeight: 1.2, overflow: "hidden" }}>{part}</span>
    );
  });
}
