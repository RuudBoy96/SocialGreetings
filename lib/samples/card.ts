import { readFile } from "node:fs/promises";
import path from "node:path";

import { fillCollage } from "@/lib/card/collage";
import { type CardDesign, DEFAULT_PILLS } from "@/lib/card/types";
import { parseSources } from "@/lib/parser";
import { analyse } from "@/lib/stats";
import type { ChatStats } from "@/lib/stats/types";
import { birthdayMessage } from "@/lib/studio/setup";

import { sampleFile } from ".";

async function samplePhoto(): Promise<string> {
  const bytes = await readFile(path.join(process.cwd(), "public", "samples", "ella.jpg"));
  return `data:image/jpeg;base64,${bytes.toString("base64")}`;
}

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
      front: "love-collage",
      collage: { density: "balanced", bubbles: fillCollage([], stats.loveThings, "balanced") },
      insideStatsPage: false,
      recipient: "Ella",
      recipientPerson: 0,
      photo: await samplePhoto(),
      pill: DEFAULT_PILLS["love-collage"],
      extras: ["golden-hour", "word-cloud", "fastest-responder"],
      message: birthdayMessage("Ella", "Josh"),
    },
  };
}
