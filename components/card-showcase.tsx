"use client";

import { useState } from "react";

import type { CardDesign } from "@/lib/card/types";
import type { ChatStats } from "@/lib/stats/types";
import { THEMES } from "@/lib/themes";
import { cn } from "@/lib/utils";

import { Card3DPreview } from "./Card3DPreview";

/** The example card on the home page, with a choice of messaging app. */
export function CardShowcase({ design, stats }: { design: CardDesign; stats: ChatStats }) {
  const [theme, setTheme] = useState(design.theme);
  return (
    <div className="min-w-0">
      <Card3DPreview design={{ ...design, theme }} stats={stats} autoPlay />
      <div role="group" aria-label="Card style" className="mt-6 flex flex-wrap justify-center gap-2">
        {THEMES.map(({ id, name, sent }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === theme}
            onClick={() => setTheme(id)}
            className={cn(
              "inline-flex h-11 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
              id === theme && "border-primary text-primary ring-1 ring-primary",
            )}
          >
            <span aria-hidden="true" className="size-3.5 rounded-full border border-black/10" style={{ background: sent.background }} />
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
