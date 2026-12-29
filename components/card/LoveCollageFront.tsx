import {
  bubblePadding,
  bubbleTilt,
  COLLAGE_AREA,
  COLLAGE_GAP,
  COLLAGE_LINE_HEIGHT,
  fitCollage,
} from "@/lib/card/collage";
import type { CollageBubble, CollageDensity } from "@/lib/card/types";
import type { CardTheme } from "@/lib/themes";

import { EmojiText } from "./emoji-text";

const EMPTY: CollageBubble[] = [{ id: "empty", text: "We love too many things to type", person: -1 }];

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
  const { size } = fitCollage(bubbles, density);
  const padding = bubblePadding(size);
  const radius = Math.min(theme.bubble.radius, size * 1.05);
  return (
    <div
      data-collage=""
      style={{
        flex: 1,
        minHeight: 0,
        width: COLLAGE_AREA.width,
        alignSelf: "center",
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        alignContent: "center",
        rowGap: COLLAGE_GAP.row,
        columnGap: COLLAGE_GAP.column,
        fontSize: size,
        lineHeight: COLLAGE_LINE_HEIGHT,
        fontWeight: 500,
      }}
    >
      {(bubbles.length > 0 ? bubbles : EMPTY).map((bubble, i) => {
        const received = bubble.person === recipientPerson;
        const style = received ? theme.received : theme.sent;
        return (
          <div
            key={bubble.id}
            className={animate ? "card-bubble-in" : undefined}
            style={{ maxWidth: "100%", animationDelay: animate ? `${i * 35}ms` : undefined }}
          >
            <div
              dir="auto"
              style={{
                padding: `${padding.y}px ${padding.x}px`,
                borderRadius: received ? `${radius}px ${radius}px ${radius}px 3px` : `${radius}px ${radius}px 3px`,
                background: style.background,
                color: style.text,
                boxShadow: theme.bubble.shadow,
                overflowWrap: "anywhere",
                transform: `rotate(${bubbleTilt(bubble, size)}deg)`,
              }}
            >
              <EmojiText>{bubble.text}</EmojiText>
            </div>
          </div>
        );
      })}
    </div>
  );
}
