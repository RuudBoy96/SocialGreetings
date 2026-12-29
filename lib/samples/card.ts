import { fillCollage } from "@/lib/card/collage";
import { type CardDesign, DEFAULT_PILLS } from "@/lib/card/types";
import { parseSources } from "@/lib/parser";
import { analyse } from "@/lib/stats";
import type { ChatStats } from "@/lib/stats/types";

import { sampleFile } from ".";

/** The example card on the home page, with real stats from the made-up sample chat. */
export async function sampleCard(): Promise<{ design: CardDesign; stats: ChatStats }> {
  const file = sampleFile("whatsapp");
  const [chat] = parseSources([{ path: file.name, text: await file.text() }]);
  const people = ["Ella", "Josh"].map((name) => ({ name, aliases: [name] }));
  const stats = chat && analyse(chat.messages, { people });
  if (!stats) throw new Error("The sample chat has no messages.");
  return {
    stats,
    design: {
      theme: "classic-green",
      front: "stats",
      collage: { density: "balanced", bubbles: fillCollage([], stats.loveThings, "balanced") },
      insideStatsPage: false,
      recipient: "Josh",
      recipientPerson: 1,
      pill: DEFAULT_PILLS.stats,
      extras: ["golden-hour", "word-cloud", "fastest-responder"],
      message: {
        greeting: "Happy birthday, Josh",
        body: "Four hundred and something days of tacos, terrible puns and goodnight texts, and I would not swap a single one.\n\nHere’s to the next year of us.",
        signOff: "All my love, Ella xx",
      },
    },
  };
}
