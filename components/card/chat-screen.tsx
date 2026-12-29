import { CheckCheck, ChevronLeft, Phone, Video } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import type { CardBubble } from "@/lib/card/bubbles";
import { splitEmoji } from "@/lib/emoji";
import type { CardTheme } from "@/lib/themes";

import { EmojiText } from "./emoji-text";
import { StatContent } from "./stat-content";

/** "Josh Lee" becomes "JL". An emoji at the start of a word is used whole. */
export function initials(name: string): string {
  const names = name.trim().split(/\s+/);
  return [names[0], names.length > 1 ? names.at(-1) : ""]
    .map((word = "") => {
      const [first] = splitEmoji(word);
      return first?.emoji ? first.text : (Array.from(first?.text ?? "").find((char) => /[\p{L}\p{N}]/u.test(char)) ?? "");
    })
    .join("")
    .toUpperCase();
}

/** The recipient's photo, or their initials in the colours of the theme. */
export function Avatar({
  theme,
  name,
  photo,
  size,
}: {
  theme: CardTheme;
  name: string;
  photo?: string;
  size: number;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: "50%",
        overflow: "hidden",
        display: "grid",
        placeItems: "center",
        background: theme.header.avatar,
        color: theme.header.avatarText,
        fontSize: size * 0.4,
        fontWeight: 600,
        lineHeight: 1,
      }}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- a local data URL that must also render in the print export
        <img src={photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        <EmojiText>{initials(name)}</EmojiText>
      )}
    </div>
  );
}

const HEADER_HEIGHT = { left: 62, center: 76 };

/** The bar with the recipient's name. It also fills the bleed above and beside it. */
export function ChatHeader({
  theme,
  name,
  photo,
  bleed,
}: {
  theme: CardTheme;
  name: string;
  photo?: string;
  bleed: { top: number; left: number; right: number };
}) {
  const { header } = theme;
  const centred = header.align === "center";
  return (
    <div
      style={{
        position: "relative",
        flexShrink: 0,
        height: HEADER_HEIGHT[header.align] + bleed.top,
        padding: `${bleed.top}px ${16 + bleed.right}px 0 ${12 + bleed.left}px`,
        display: "flex",
        alignItems: "center",
        gap: 11,
        background: header.background,
        color: header.text,
        borderBottom: `1px solid ${header.border}`,
      }}
    >
      <ChevronLeft size={22} color={header.icons} strokeWidth={2.2} style={{ flexShrink: 0, marginRight: -4 }} />
      <div
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: centred ? "column" : "row",
          alignItems: "center",
          gap: centred ? 2 : 11,
        }}
      >
        <Avatar theme={theme} name={name} photo={photo} size={centred ? 44 : 40} />
        <div style={{ minWidth: 0, maxWidth: "100%" }}>
          <div
            dir="auto"
            style={{
              fontSize: centred ? 13 : 17,
              fontWeight: 600,
              lineHeight: 1.3,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            <EmojiText>{name}</EmojiText>
          </div>
          {header.subtitle && (
            <div style={{ fontSize: 12, lineHeight: 1.3, color: header.muted }}>{header.subtitle}</div>
          )}
        </div>
      </div>
      <Video size={22} color={header.icons} strokeWidth={1.9} style={{ flexShrink: 0 }} />
      {!centred && <Phone size={19} color={header.icons} strokeWidth={1.9} style={{ flexShrink: 0, marginLeft: 6 }} />}
    </div>
  );
}

function Tail({ sent, position, color }: { sent: boolean; position: "top" | "bottom"; color: string }) {
  const style: CSSProperties = {
    position: "absolute",
    [position]: 0,
    [sent ? "right" : "left"]: -7,
    transform: sent ? undefined : "scaleX(-1)",
  };
  const path = position === "top" ? "M0 0H13Q15 0 14 2L0 14Z" : "M0 0H8Q8 12 15 16Q4 17 0 11Z";
  return (
    <svg aria-hidden="true" width={15} height={17} viewBox="0 0 15 17" style={style}>
      <path d={path} fill={color} />
    </svg>
  );
}

/** Lays stats out as a conversation, with the two people taking turns. */
export function ChatBubbles({
  theme,
  bubbles,
  avatar,
  animate = false,
}: {
  theme: CardTheme;
  bubbles: CardBubble[];
  /** Shown as the read receipt in apps that use a tiny photo. */
  avatar: ReactNode;
  animate?: boolean;
}) {
  const { bubble: shape, receipt } = theme;
  return bubbles.map((bubble, i) => {
    const sent = i % 2 === 1;
    const style = sent ? theme.sent : theme.received;
    const corner = shape.tail === "none" ? shape.radius : 3;
    const outer = sent ? "Right" : "Left";
    const isLastSent = sent && i >= bubbles.length - 2;
    return (
      <div
        key={bubble.kind === "fact" ? bubble.title : i}
        className={animate ? "card-bubble-in" : undefined}
        style={{
          alignSelf: sent ? "flex-end" : "flex-start",
          maxWidth: "90%",
          animationDelay: animate ? `${i * 160}ms` : undefined,
          transformOrigin: sent ? "right bottom" : "left bottom",
        }}
      >
        <div
          style={{
            position: "relative",
            padding: theme.showTimes ? "7px 12px 5px 13px" : "8px 13px 9px",
            borderRadius: shape.radius,
            ...(shape.tail === "top" && { [`borderTop${outer}Radius`]: 0 }),
            ...(shape.tail === "bottom" && { [`borderBottom${outer}Radius`]: corner }),
            background: style.background,
            color: style.text,
            boxShadow: shape.shadow,
          }}
        >
          {shape.tail !== "none" && <Tail sent={sent} position={shape.tail} color={style.background} />}
          <StatContent bubble={bubble} style={style} />
          {theme.showTimes && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                height: 13,
                marginTop: bubble.kind === "pet-names" ? -11 : 0,
                gap: 3,
                fontSize: 10,
                lineHeight: 1.2,
                color: style.muted,
              }}
            >
              09:{String(i + 1).padStart(2, "0")}
              {sent && receipt.kind === "ticks" && <CheckCheck size={14} color={receipt.color} strokeWidth={2.2} />}
            </div>
          )}
        </div>
        {isLastSent && receipt.kind !== "ticks" && (
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 3, fontSize: 10.5, lineHeight: 1.3, color: receipt.color }}>
            {receipt.kind === "text" ? receipt.label : avatar}
          </div>
        )}
      </div>
    );
  });
}
