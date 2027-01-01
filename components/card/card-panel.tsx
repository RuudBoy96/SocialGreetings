import { memo } from "react";

import { LogoMark } from "@/components/logo";
import { extraBubble, formatNumber } from "@/lib/card/bubbles";
import { fitMessage, MESSAGE_AREA, MESSAGE_GAP, MESSAGE_LINE_HEIGHT } from "@/lib/card/message";
import { type CardDesign, PANEL_WIDTH } from "@/lib/card/types";
import type { PanelSide } from "@/lib/print/formats";
import type { ChatStats } from "@/lib/stats/types";
import { activeExtras } from "@/lib/pricing";
import { type CardTheme, getTheme } from "@/lib/themes";

import { Avatar, ChatBubbles, ChatHeader } from "./chat-screen";
import { Doodles } from "./doodles";
import { EmojiText } from "./emoji-text";
import { LoveCollageFront } from "./LoveCollageFront";
import { StatsPanel } from "./StatsPanel";

/** Extra space around the panel that the printer cuts off, in panel units. */
export interface Bleed {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const NO_BLEED: Bleed = { top: 0, right: 0, bottom: 0, left: 0 };

const CHAT_FONT = "var(--font-inter), sans-serif";
const SERIF_FONT = "var(--font-fraunces), serif";
const INK = "#2b2623";

function Wallpaper({ theme }: { theme: CardTheme }) {
  return (
    <div style={{ position: "absolute", inset: 0, background: theme.wallpaper.background }}>
      {theme.wallpaper.doodles && <Doodles color={theme.wallpaper.doodles} />}
    </div>
  );
}

const insets = ({ top, right, bottom, left }: Bleed) => `${top}px ${right}px ${bottom}px ${left}px`;

function chatArea(bleed: Bleed) {
  return {
    position: "relative",
    flex: 1,
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-evenly",
    padding: insets({ top: 8, right: 17 + bleed.right, bottom: 14 + bleed.bottom, left: 17 + bleed.left }),
  } as const;
}

function Pill({ theme, children }: { theme: CardTheme; children: string }) {
  if (!children) return null;
  return (
    <div
      style={{
        alignSelf: "center",
        maxWidth: "90%",
        padding: "4px 12px",
        borderRadius: 9,
        background: theme.pill.background,
        color: theme.pill.text,
        fontSize: 12.5,
        fontWeight: 600,
        lineHeight: 1.35,
        textAlign: "center",
        overflowWrap: "anywhere",
      }}
    >
      <EmojiText>{children}</EmojiText>
    </div>
  );
}

function FrontPanel({ design, stats, bleed, animate }: PanelContentProps) {
  const theme = getTheme(design.theme);
  return (
    <>
      <Wallpaper theme={theme} />
      <ChatHeader theme={theme} name={design.recipient} photo={design.photo} bleed={bleed} />
      <div style={chatArea(bleed)}>
        <Pill theme={theme}>{design.pill}</Pill>
        {design.front === "love-collage" ? (
          <LoveCollageFront
            theme={theme}
            {...design.collage}
            recipientPerson={design.recipientPerson}
            animate={animate}
          />
        ) : (
          <StatsPanel theme={theme} stats={stats} animate={animate} />
        )}
      </div>
    </>
  );
}

function InsideLeftPanel({ design, stats, bleed }: PanelContentProps) {
  const theme = getTheme(design.theme);
  const bubbles = activeExtras(design).map((extra) => extraBubble(stats, extra)).filter((bubble) => bubble !== null);
  if (!design.inside || (design.inside === "extra-stats" && bubbles.length === 0)) return null;
  return (
    <>
      <Wallpaper theme={theme} />
      {design.inside === "love-collage" && <ChatHeader theme={theme} name={design.recipient} photo={design.photo} bleed={bleed} />}
      <div style={{ ...chatArea(bleed), paddingTop: 16 + bleed.top }}>
        {design.inside === "stats" && <Pill theme={theme}>Our Love Stats</Pill>}
        {design.inside === "love-collage" && <Pill theme={theme}>Things We Love</Pill>}
        {design.inside === "stats" ? (
          <StatsPanel theme={theme} stats={stats} animate={false} />
        ) : design.inside === "love-collage" ? (
          <LoveCollageFront
            theme={theme}
            {...design.collage}
            recipientPerson={design.recipientPerson}
            animate={false}
          />
        ) : (
          <ChatBubbles
            theme={theme}
            bubbles={bubbles}
            avatar={<Avatar theme={theme} name={design.recipient} photo={design.photo} size={15} />}
          />
        )}
      </div>
    </>
  );
}

function InsideRightPanel({ design: { message }, bleed }: PanelContentProps) {
  const sizes = fitMessage(message);
  const text = { whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0 } as const;
  return (
    <div style={{ position: "relative", flex: 1, display: "grid", placeItems: "center", padding: insets(bleed) }}>
      <div
        style={{
          width: MESSAGE_AREA.width,
          display: "flex",
          flexDirection: "column",
          gap: MESSAGE_GAP,
          fontFamily: SERIF_FONT,
          lineHeight: MESSAGE_LINE_HEIGHT,
          textAlign: "center",
          color: INK,
        }}
      >
        {message.greeting.trim() && (
          <p dir="auto" style={{ ...text, fontSize: sizes.greeting, fontWeight: 500 }}><EmojiText>{message.greeting}</EmojiText></p>
        )}
        {message.body.trim() && (
          <p dir="auto" style={{ ...text, fontSize: sizes.body }}><EmojiText>{message.body}</EmojiText></p>
        )}
        {message.signOff.trim() && (
          <p dir="auto" style={{ ...text, fontSize: sizes.signOff, fontStyle: "italic" }}><EmojiText>{message.signOff}</EmojiText></p>
        )}
      </div>
    </div>
  );
}

function BackPanel({ stats, bleed }: PanelContentProps) {
  return (
    <div
      style={{
        position: "relative",
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-end",
        padding: insets({ ...bleed, bottom: bleed.bottom + 58 }),
        textAlign: "center",
        color: INK,
      }}
    >
      <LogoMark style={{ width: 34, height: 34 }} />
      <div style={{ marginTop: 10, fontFamily: SERIF_FONT, fontSize: 17, fontWeight: 600, lineHeight: 1.3 }}>
        Social Greetings
      </div>
      <div style={{ marginTop: 3, fontSize: 11, lineHeight: 1.45, color: "#6b6460" }}>
        Made from {formatNumber(stats.messages.total)} real messages
      </div>
    </div>
  );
}

interface PanelContentProps {
  design: CardDesign;
  stats: ChatStats;
  bleed: Bleed;
  animate: boolean;
}

const PANELS = {
  front: FrontPanel,
  back: BackPanel,
  "inside-left": InsideLeftPanel,
  "inside-right": InsideRightPanel,
} satisfies Record<PanelSide, unknown>;

export interface CardPanelProps {
  side: PanelSide;
  design: CardDesign;
  stats: ChatStats;
  /** Height of the trimmed panel when it is `PANEL_WIDTH` wide. */
  height: number;
  bleed?: Bleed;
  /** Brings the chat bubbles in one by one. Leave off for print. */
  animate?: boolean;
}

/** One page of the card, used for both the preview and the printed file. */
export const CardPanel = memo(function CardPanel({
  side,
  design,
  stats,
  height,
  bleed = NO_BLEED,
  animate = false,
}: CardPanelProps) {
  const Panel = PANELS[side];
  return (
    <div
      data-panel={side}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        width: PANEL_WIDTH + bleed.left + bleed.right,
        height: height + bleed.top + bleed.bottom,
        overflow: "hidden",
        background: "#ffffff",
        fontFamily: CHAT_FONT,
        fontSize: 14,
        fontWeight: 400,
        fontStyle: "normal",
        lineHeight: 1.4,
        color: INK,
        letterSpacing: 0,
        wordSpacing: "normal",
        textAlign: "left",
        // Keeps letter widths in proportion at every size, so lines break the same in print.
        textRendering: "geometricPrecision",
      }}
    >
      <Panel design={design} stats={stats} bleed={bleed} animate={animate} />
    </div>
  );
});
