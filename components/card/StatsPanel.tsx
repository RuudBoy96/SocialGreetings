import { formatNumber, includedBubbles } from "@/lib/card/bubbles";
import type { ChatStats } from "@/lib/stats/types";
import type { CardTheme } from "@/lib/themes";

import { EmojiText } from "./emoji-text";
import { StatContent } from "./stat-content";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function keepsakeDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTHS[(month ?? 1) - 1]} ${year}`;
}

/**
 * The love stats, used on the stats front and on the inside-left page.
 * Inline styles, because the print export cannot see the site stylesheet.
 */
export function StatsPanel({
  theme,
  stats,
  animate,
}: {
  theme: CardTheme;
  stats: ChatStats;
  animate: boolean;
}) {
  const ink = theme.received;
  const accent = theme.sent;
  const cores = includedBubbles(stats);
  const first = stats.firstLove;
  return (
    <div
      data-stats=""
      style={{
        flex: 1,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 6,
        color: ink.text,
      }}
    >
      <div
        className={animate ? "card-bubble-in" : undefined}
        style={{
          alignSelf: "center",
          textAlign: "center",
          padding: "6px 14px 7px",
          borderRadius: 14,
          background: accent.background,
          color: accent.text,
          boxShadow: theme.bubble.shadow,
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.03em", color: accent.accent }}>
          {formatNumber(stats.messages.total)}
        </div>
        <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.3 }}>messages together</div>
      </div>

      {first && (
        <div
          style={{
            alignSelf: "center",
            padding: "4px 12px",
            borderRadius: 999,
            background: theme.pill.background,
            color: theme.pill.text,
            fontSize: 11.5,
            fontWeight: 600,
            lineHeight: 1.3,
            textAlign: "center",
          }}
        >
          {first.said === "i-love-you" ? "First “I love you”" : "First “love”"}: {keepsakeDate(first.date)}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        {cores.map((bubble, i) => (
          <div
            key={bubble.kind === "note" ? bubble.text : bubble.kind}
            className={animate ? "card-bubble-in" : undefined}
            style={{
              gridColumn: bubble.kind === "love-chart" || bubble.kind === "pet-names" ? "1 / -1" : undefined,
              padding: "6px 8px 7px",
              borderRadius: 12,
              background: i % 2 === 0 ? ink.background : accent.background,
              color: i % 2 === 0 ? ink.text : accent.text,
              boxShadow: theme.bubble.shadow,
              animationDelay: animate ? `${80 + i * 70}ms` : undefined,
              minWidth: 0,
            }}
          >
            <StatContent bubble={bubble} style={i % 2 === 0 ? ink : accent} compact />
          </div>
        ))}
      </div>

      {stats.affectionEmojis.length > 0 && (
        <div style={{ display: "flex", justifyContent: "center", gap: 5, flexWrap: "wrap" }}>
          {stats.affectionEmojis.map(({ emoji, count }) => (
            <div
              key={emoji}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: "3px 8px",
                borderRadius: 999,
                background: theme.pill.background,
                color: theme.pill.text,
                fontSize: 11,
                fontWeight: 600,
                lineHeight: 1.2,
              }}
            >
              <EmojiText>{emoji}</EmojiText>
              {formatNumber(count)}
            </div>
          ))}
        </div>
      )}

      {stats.loveStreak && (
        <div
          style={{
            alignSelf: "stretch",
            textAlign: "center",
            padding: "6px 10px",
            borderRadius: 12,
            background: accent.background,
            color: accent.text,
            boxShadow: theme.bubble.shadow,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.3, color: accent.muted }}>Longest streak</div>
          <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.2, color: accent.accent }}>
            {formatNumber(stats.loveStreak.days)} {stats.loveStreak.days === 1 ? "day" : "days"}
          </div>
          <div style={{ fontSize: 10.5, lineHeight: 1.3, color: accent.muted }}>
            {keepsakeDate(stats.loveStreak.from)} to {keepsakeDate(stats.loveStreak.to)}
          </div>
        </div>
      )}
    </div>
  );
}
