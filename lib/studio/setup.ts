import { extraBubble } from "@/lib/card/bubbles";
import { fillCollage } from "@/lib/card/collage";
import { type CardDesign, DEFAULT_PILLS, EXTRA_STATS, type ExtraStat } from "@/lib/card/types";
import type { ChatSummary } from "@/lib/chat/protocol";
import type { ChatStats, Person } from "@/lib/stats/types";
import { STARTING_THEME } from "@/lib/themes";

export type PersonSide = 0 | 1 | "out";

/** Splits a typed list on commas or new lines, and drops repeats. */
export function splitList(text: string): string[] {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const part of text.split(/[\n,]/)) {
    const item = part.trim();
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }
  return items;
}

/** The two people who sent the most messages, and everyone else left out. */
export function defaultSides(chat: ChatSummary): Record<string, PersonSide> {
  const sides: Record<string, PersonSide> = {};
  chat.senders.forEach(({ name }, index) => {
    sides[name] = index === 0 ? 0 : index === 1 ? 1 : "out";
  });
  return sides;
}

/** Builds the two people for the card. Null when either side has nobody on it. */
export function peopleFromSides(
  senders: string[],
  sides: Record<string, PersonSide>,
  names: [string, string],
): Person[] | null {
  const groups: [string[], string[]] = [[], []];
  for (const sender of senders) {
    const side = sides[sender];
    if (side === 0 || side === 1) groups[side].push(sender);
  }
  if (groups[0].length === 0 || groups[1].length === 0) return null;
  return [
    { name: names[0].trim() || groups[0][0]!, aliases: groups[0] },
    { name: names[1].trim() || groups[1][0]!, aliases: groups[1] },
  ];
}

/** The message a new card starts with. The customer can edit every line. */
export function birthdayMessage(recipient: string, from?: string) {
  return {
    greeting: `Happy birthday, ${recipient}`,
    body: "A year of ordinary days with you has been my favourite part of us. Thank you for the late-night texts, the terrible jokes, and the way you make even a hard day feel lighter.\n\nI hope this next year is even kinder.",
    signOff: from ? `All my love, ${from} xx` : "All my love xx",
  };
}

export function startingDesign(chat: ChatSummary, stats: ChatStats): CardDesign {
  const named = stats.people.indexOf(chat.title);
  const recipientPerson = named >= 0 ? named : Math.min(1, Math.max(0, stats.people.length - 1));
  const recipient = stats.people[recipientPerson] ?? "";
  return {
    theme: STARTING_THEME[chat.platform],
    front: "love-collage",
    collage: { density: "balanced", bubbles: fillCollage([], stats.loveThings, "balanced") },
    insideStatsPage: false,
    recipient,
    recipientPerson,
    pill: DEFAULT_PILLS["love-collage"],
    extras: [],
    message: birthdayMessage(recipient),
  };
}

/** Extras the chat has enough messages to show. */
export function offeredExtras(stats: ChatStats): ExtraStat[] {
  return EXTRA_STATS.filter((extra) => extraBubble(stats, extra) !== null);
}

export function keepOfferedExtras(extras: ExtraStat[], stats: ChatStats): ExtraStat[] {
  const offered = new Set(offeredExtras(stats));
  return extras.filter((extra) => offered.has(extra));
}

export function showDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
