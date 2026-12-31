import {
  bubbleBox,
  bubblePadding,
  COLLAGE_AREA,
  COLLAGE_GAP,
  COLLAGE_LINE_HEIGHT,
  collageFlow,
  fitCollage,
  monthBox,
  MONTH_SIZE,
} from "@/lib/card/collage";
import type { CollageBubble, CollageDensity } from "@/lib/card/types";
import type { CardTheme } from "@/lib/themes";

import { EmojiText } from "./emoji-text";

const EMPTY: CollageBubble[] = [{ id: "empty", text: "We love too many things to type", person: -1 }];

/**
 * A tight collage of things the couple love. The same component draws the preview and the
 * printed card, so it uses inline styles instead of Tailwind classes.
 */
export function LoveCollageFront({
  theme,
  bubbles,
  density,
  recipientPerson,
  animate,
}: {
  theme: CardTheme;
  bubbles: CollageBubble[];
  density: CollageDensity;
  /** Their bubbles are the white ones. Both colours share the same rows. */
  recipientPerson: number;
  animate: boolean;
}) {
  const shown = bubbles.length > 0 ? bubbles : EMPTY;
  const { size } = fitCollage(shown, density);
  const padding = bubblePadding(size);
  const radius = Math.min(theme.bubble.radius, size * 1.15);
  return (
    <div
      data-collage=""
      style={{
        flex: 1,
        minHeight: 0,
        width: "100%",
        maxWidth: COLLAGE_AREA.width,
        alignSelf: "center",
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "flex-start",
        alignItems: "center",
        alignContent: "flex-start",
        gap: COLLAGE_GAP.row,
        padding: "2px 0",
        boxSizing: "border-box",
        fontSize: size,
        lineHeight: COLLAGE_LINE_HEIGHT,
        fontWeight: 500,
      }}
    >
      {collageFlow(shown, size).map((item, i) => {
        if (item.kind === "month") {
          return (
            <div
              key={item.id}
              style={{
                flexGrow: 0,
                flexShrink: 0,
                width: monthBox(item.label).width,
                padding: "4px 10px",
                borderRadius: 8,
                background: theme.pill.background,
                color: theme.pill.text,
                fontSize: MONTH_SIZE,
                fontWeight: 600,
                lineHeight: 1.25,
                whiteSpace: "nowrap",
                boxSizing: "border-box",
                textAlign: "center",
              }}
            >
              {item.label}
            </div>
          );
        }
        const received = item.person === recipientPerson;
        const style = received ? theme.received : theme.sent;
        const box = bubbleBox(item, size);
        return (
          <div
            key={item.id}
            className={animate ? "card-bubble-in" : undefined}
            dir="auto"
            style={{
              display: "flex",
              alignItems: "center",
              flexGrow: 0,
              flexShrink: 0,
              // The grown width is set outright, so the preview and the print SVG fill each row the same way.
              flexBasis: Math.min(COLLAGE_AREA.width, box.width + item.grow),
              width: Math.min(COLLAGE_AREA.width, box.width + item.grow),
              maxWidth: Math.min(COLLAGE_AREA.width, box.width + item.grow),
              padding: `${padding.y}px ${padding.x}px`,
              borderRadius: radius,
              background: style.background,
              color: style.text,
              boxShadow: theme.bubble.shadow,
              animationDelay: animate ? `${i * 35}ms` : undefined,
              boxSizing: "border-box",
            }}
          >
            <span
              style={{
                display: box.lines > 1 ? "-webkit-box" : "block",
                WebkitLineClamp: box.lines > 1 ? box.lines : undefined,
                WebkitBoxOrient: box.lines > 1 ? "vertical" : undefined,
                overflow: box.lines > 1 ? "hidden" : undefined,
                whiteSpace: box.lines > 1 ? "normal" : "nowrap",
                overflowWrap: box.lines > 1 ? "break-word" : "normal",
                width: "100%",
              }}
            >
              <EmojiText>{item.text}</EmojiText>
            </span>
          </div>
        );
      })}
    </div>
  );
}
