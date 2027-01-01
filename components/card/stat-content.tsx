import { type ReactNode, useMemo } from "react";

import { type CardBubble, formatCompact, formatNumber } from "@/lib/card/bubbles";
import { heartOutline, layoutHeartCloud } from "@/lib/card/heart-cloud";
import type { BubbleStyle } from "@/lib/themes";

import { EmojiText } from "./emoji-text";

const ellipsis = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;
const CLOUD = { width: 250, height: 214 };

function Title({ children, compact }: { children: ReactNode; compact?: boolean }) {
  return <div style={{ fontSize: compact ? 12 : 14.5, fontWeight: 600, lineHeight: 1.3 }}>{children}</div>;
}

function LoveChart({ bubble, style, compact }: ContentProps<"love-chart">) {
  const most = Math.max(...bubble.months.map(({ count }) => count));
  const plot = compact ? 36 : 62;
  const bar = compact ? 26 : 48;
  return (
    <>
      <Title compact={compact}>{bubble.title}</Title>
      <div style={{ display: "flex", gap: compact ? 3 : 5, marginTop: compact ? 4 : 9, width: compact ? "100%" : 300 }}>
        {bubble.months.map(({ label, count }, i) => (
          <div key={i} style={{ flex: 1, minWidth: 0, maxWidth: 40, textAlign: "center" }}>
            <div style={{ height: plot, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
              <div style={{ fontSize: compact ? 8 : 9.5, lineHeight: 1.3, fontWeight: 600 }}>
                {count > 0 && formatCompact(count)}
              </div>
              <div
                style={{
                  height: count > 0 ? Math.max(3, (count / most) * bar) : 2,
                  borderRadius: 3,
                  background: count > 0 ? style.accent : style.track,
                }}
              />
            </div>
            <div style={{ marginTop: 2, fontSize: compact ? 8.5 : 10, lineHeight: 1.2, color: style.muted }}>{label}</div>
          </div>
        ))}
      </div>
    </>
  );
}

function Count({ bubble, style, compact }: ContentProps<"count">) {
  return (
    <>
      <Title compact={compact}>{bubble.title}</Title>
      <div style={{ display: "flex", alignItems: "center", gap: compact ? 8 : 14, marginTop: 2 }}>
        <div style={{ fontSize: compact ? 26 : 38, fontWeight: 700, lineHeight: 1.15, letterSpacing: "-0.03em", color: style.accent }}>
          {formatNumber(bubble.total)}
        </div>
        <div style={{ fontSize: compact ? 10.5 : 12, lineHeight: 1.35, color: style.muted, minWidth: 0 }}>
          {bubble.split.map(({ name, value }, i) => (
            <div key={i} style={{ display: "flex", gap: 5 }}>
              <span style={{ ...ellipsis, maxWidth: compact ? 62 : 105 }}>
                <EmojiText>{name}</EmojiText>
              </span>
              <span>{formatNumber(value)}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function Kisses({ bubble, style, compact }: ContentProps<"kisses">) {
  return (
    <>
      <Title compact={compact}>{bubble.title}</Title>
      <div style={{ display: "flex", gap: compact ? 8 : 22, marginTop: 4 }}>
        {bubble.people.map(({ name, value }, i) => (
          <div key={i} style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
              <span style={{ fontSize: compact ? 18 : 26, fontWeight: 700, lineHeight: 1.2, letterSpacing: "-0.02em", color: style.accent }}>
                {value > 0 && value < 0.1 ? "0.1" : value.toFixed(1)}
              </span>
              <span style={{ fontSize: compact ? 12 : 17, fontWeight: 600, color: style.accent }}>
                {"x".repeat(Math.min(5, Math.round(value)))}
              </span>
            </div>
            <div style={{ ...ellipsis, maxWidth: compact ? 78 : 125, fontSize: compact ? 10.5 : 12, lineHeight: 1.35, color: style.muted }}><EmojiText>{name}</EmojiText></div>
          </div>
        ))}
      </div>
    </>
  );
}

function PetNames({ bubble, style, compact }: ContentProps<"pet-names">) {
  const row = compact ? 16 : 21;
  return (
    <>
      <Title compact={compact}>{bubble.title}</Title>
      <div style={{ marginTop: compact ? 3 : 6, width: compact ? "100%" : 282 }}>
        {bubble.names.map(({ name, total, counts }) => {
          const most = Math.max(...counts);
          return (
            <div key={name} style={{ display: "flex", alignItems: "flex-end", gap: compact ? 6 : 10, height: row }}>
              <div style={{ ...ellipsis, width: compact ? 72 : 88, fontSize: compact ? 11 : 13, fontWeight: 500, lineHeight: `${row - 4}px` }}><EmojiText>{name}</EmojiText></div>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 2, flex: 1, height: row - 4, paddingBottom: 3 }}>
                {counts.map((count, i) => (
                  <div
                    key={i}
                    style={{
                      flex: 1,
                      maxWidth: 28,
                      height: count > 0 ? Math.max(3, (count / most) * (compact ? 10 : 14)) : 1.5,
                      borderRadius: 1.5,
                      background: count > 0 ? style.accent : style.track,
                    }}
                  />
                ))}
              </div>
              <div style={{ minWidth: 28, textAlign: "right", fontSize: compact ? 11 : 13, fontWeight: 700, lineHeight: `${row - 4}px` }}>
                {formatNumber(total)}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 2, paddingLeft: compact ? 78 : 98, fontSize: compact ? 9 : 10, lineHeight: 1.2, color: style.muted }}>{bubble.period}</div>
    </>
  );
}

function Fact({ bubble, style }: ContentProps<"fact">) {
  return (
    <>
      <Title>{bubble.title}</Title>
      <div style={{ ...ellipsis, marginTop: 1, fontSize: 24, fontWeight: 700, lineHeight: 1.25, letterSpacing: "-0.02em", color: style.accent }}>
        <EmojiText>{bubble.value}</EmojiText>
      </div>
      <div style={{ fontSize: 12, lineHeight: 1.4, color: style.muted }}>{bubble.detail}</div>
    </>
  );
}

function WordCloud({ bubble, style }: ContentProps<"word-cloud">) {
  const words = useMemo(() => layoutHeartCloud(bubble.words, CLOUD.width, CLOUD.height), [bubble.words]);
  const outline = heartOutline(CLOUD.width, CLOUD.height);
  return (
    <>
      <Title>{bubble.title}</Title>
      <svg
        role="img"
        aria-label={bubble.words.slice(0, 10).map(({ word }) => word).join(", ")}
        width={CLOUD.width}
        height={CLOUD.height}
        viewBox={`0 0 ${CLOUD.width} ${CLOUD.height}`}
        style={{ display: "block", margin: "6px auto 0" }}
      >
        <polygon points={outline.map((point) => point.map((n) => n.toFixed(1)).join()).join(" ")} fill={style.track} />
        {words.map(({ word, x, y, size }, i) => (
          <text
            key={i}
            x={x.toFixed(2)}
            y={(y + size * 0.34).toFixed(2)}
            fontSize={size.toFixed(2)}
            fontWeight={size > 14 ? 700 : 600}
            textAnchor="middle"
            fill={i % 3 === 1 ? style.text : style.accent}
          >
            {word}
          </text>
        ))}
      </svg>
    </>
  );
}

interface ContentProps<K extends CardBubble["kind"]> {
  bubble: Extract<CardBubble, { kind: K }>;
  style: BubbleStyle;
  compact?: boolean;
}

export function StatContent({
  bubble,
  style,
  compact = false,
}: {
  bubble: CardBubble;
  style: BubbleStyle;
  compact?: boolean;
}) {
  switch (bubble.kind) {
    case "love-chart":
      return <LoveChart bubble={bubble} style={style} compact={compact} />;
    case "count":
      return <Count bubble={bubble} style={style} compact={compact} />;
    case "kisses":
      return <Kisses bubble={bubble} style={style} compact={compact} />;
    case "pet-names":
      return <PetNames bubble={bubble} style={style} compact={compact} />;
    case "fact":
      return <Fact bubble={bubble} style={style} />;
    case "word-cloud":
      return <WordCloud bubble={bubble} style={style} />;
    case "note":
      return <div style={{ fontSize: compact ? 12 : 15, lineHeight: 1.4, maxWidth: 270 }}>{bubble.text}</div>;
  }
}
