"use client";

import { useState } from "react";

import { type CardDesign, type CardFront, DEFAULT_PILLS } from "@/lib/card/types";
import type { ChatStats } from "@/lib/stats/types";

import { Card3DPreview } from "./Card3DPreview";
import { Choices } from "./choices";
import { FRONT_CHOICES, THEME_CHOICES } from "./studio/options";

/** The example card on the home page, with a choice of front and style. */
export function CardShowcase({ design, stats }: { design: CardDesign; stats: ChatStats }) {
  const [theme, setTheme] = useState(design.theme);
  const [front, setFront] = useState<CardFront>(design.front);
  return (
    <div className="min-w-0">
      <Card3DPreview design={{ ...design, theme, front, pill: DEFAULT_PILLS[front] }} stats={stats} autoPlay scrubber />
      <div className="mt-6 grid gap-3">
        <Choices legend="Card front" hideLegend options={FRONT_CHOICES} value={front} onChange={setFront} className="justify-center" />
        <Choices legend="Card style" hideLegend options={THEME_CHOICES} value={theme} onChange={setTheme} className="justify-center" />
      </div>
    </div>
  );
}
