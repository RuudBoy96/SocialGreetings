import {
  bubbleBox,
  bubbleNudge,
  bubblePadding,
  bubbleTilt,
  COLLAGE_AREA,
  COLLAGE_GAP,
  COLLAGE_LINE_HEIGHT,
  collageItems,
  fitCollage,
  showsStamp,
  stampLabel,
  wrapsEarly,
} from "@/lib/card/collage";
import type { CollageBubble, CollageDensity } from "@/lib/card/types";
import type { CardTheme } from "@/lib/themes";

import { EmojiText } from "./emoji-text";

const EMPTY: CollageBubble[] = [{ id: "empty", text: "We love too many things to type", person: -1 }];

function Ticks({ color }: { color: string }) {
  return (
    <svg aria-hidden="true" width={11} height={8} viewBox="0 0 12 8" style={{ flexShrink: 0 }}>
      <path d="M1 4.2 3.1 6.4 7.2 1.4" fill="none" stroke={color} strokeWidth={1.3} strokeLinecap="round" />
      <path d="M4.4 4.2 6.5 6.4 10.8 1.2" fill="none" stroke={color} strokeWidth={1.3} strokeLinecap="round" />
    </svg>
  );
}

/**
 * A loose collage of things the couple love. The same component draws the preview and the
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
  /** Their bubbles are the "received" ones, as in a chat on the sender's phone. */
  recipientPerson: number;
  animate: boolean;
}) {
  const shown = bubbles.length > 0 ? bubbles : EMPTY;
  const { size } = fitCollage(shown, density);
  const padding = bubblePadding(size);
  const radius = Math.min(theme.bubble.radius, size * 1.05);
  const tick = theme.receipt.color;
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
        justifyContent: "space-between",
        alignItems: "stretch",
        alignContent: "space-between",
        rowGap: COLLAGE_GAP.row,
        columnGap: COLLAGE_GAP.column,
        // Leaves room for the tilt, which does not change the layout size.
        padding: "5px 4px",
        boxSizing: "border-box",
        fontSize: size,
        lineHeight: COLLAGE_LINE_HEIGHT,
        fontWeight: 500,
      }}
    >
      {collageItems(shown, size).map((item, i) => {
        if (item.kind === "month") {
          return (
            <div
              key={item.id}
              style={{
                flexBasis: "100%",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  padding: "3px 10px",
                  borderRadius: 8,
                  background: theme.pill.background,
                  color: theme.pill.text,
                  fontSize: 11,
                  fontWeight: 600,
                  lineHeight: 1.3,
                }}
              >
                {item.label}
              </div>
            </div>
          );
        }
        const received = item.person === recipientPerson;
        const style = received ? theme.received : theme.sent;
        const box = bubbleBox(item, size);
        const stamped = showsStamp(item, size);
        return (
          <div
            key={item.id}
            className={animate ? "card-bubble-in" : undefined}
            style={{
              display: "flex",
              flexShrink: 0,
              maxWidth: wrapsEarly(item.text) ? `${WRAP_PERCENT}%` : "100%",
              animationDelay: animate ? `${i * 35}ms` : undefined,
            }}
          >
            <div
              dir="auto"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                width: box.lines > 1 ? "100%" : undefined,
                padding: `${padding.y}px ${padding.x}px`,
                borderRadius: received ? `${radius}px ${radius}px ${radius}px 3px` : `${radius}px ${radius}px 3px`,
                background: style.background,
                color: style.text,
                boxShadow: theme.bubble.shadow,
                whiteSpace: box.lines > 1 ? "normal" : "nowrap",
                overflowWrap: box.lines > 1 ? "anywhere" : "normal",
                transform: `translateX(${bubbleNudge(received)}px) rotate(${bubbleTilt(item, size)}deg)`,
              }}
            >
              <EmojiText>{item.text}</EmojiText>
              {stamped && item.date && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: 3,
                    marginTop: 1,
                    fontSize: 8,
                    fontWeight: 500,
                    lineHeight: 1.2,
                    color: style.muted,
                  }}
                >
                  {stampLabel(item.date)}
                  <Ticks color={tick} />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const WRAP_PERCENT = 58;
