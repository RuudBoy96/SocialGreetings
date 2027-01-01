"use client";

import { Plus, Shuffle, Sparkles, X } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";

import { Choices } from "@/components/choices";
import { Button } from "@/components/ui/button";
import { DENSITIES, fillCollage, fitCollage, shuffle, trimCollage } from "@/lib/card/collage";
import { cleanLine } from "@/lib/card/text";
import { CARD_LIMITS, type CardDesign, type CollageBubble, type CollageDensity } from "@/lib/card/types";
import type { LoveThing } from "@/lib/stats/types";

import { DENSITY_CHOICES, FIELD } from "./options";

const WARNINGS = {
  ok: "",
  crowded: "It’s getting cosy in there, so the text is smaller. Remove a bubble or two to make it bigger.",
  "too-full": "That’s more than we can keep inside the safe zone. Remove a few bubbles, or shorten the long ones.",
};

function BubbleRow({
  bubble,
  sender,
  onEdit,
  onRemove,
}: {
  bubble: CollageBubble;
  sender: string;
  onEdit: (text: string) => void;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState(bubble.text);
  return (
    <li className="flex items-center gap-2">
      <input
        aria-label={`Bubble from ${sender}`}
        className={FIELD}
        value={draft}
        onChange={({ target }) => {
          const text = cleanLine(target.value, CARD_LIMITS.bubble);
          setDraft(text);
          if (text.trim()) onEdit(text.trim());
        }}
        onBlur={() => setDraft(bubble.text)}
      />
      <span className="w-10 shrink-0 sm:w-16 truncate text-sm text-muted-foreground">{sender}</span>
      <Button data-remove="" variant="ghost" size="icon" aria-label={`Remove “${bubble.text}”`} onClick={onRemove}>
        <X aria-hidden="true" />
      </Button>
    </li>
  );
}

/** Choose, edit, add and shuffle the bubbles on the "things we love" front. */
export function CollageEditor({
  collage,
  things,
  people,
  onChange,
}: {
  collage: CardDesign["collage"];
  things: LoveThing[];
  people: string[];
  onChange: (collage: CardDesign["collage"]) => void;
}) {
  const { bubbles, density } = collage;
  /** Bubbles the person wrote or changed, which shuffling must not throw away. */
  const [own, setOwn] = useState<ReadonlySet<string>>(new Set());
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const [round, setRound] = useState(0);
  const [added, setAdded] = useState(0);
  const [draft, setDraft] = useState("");
  const [sender, setSender] = useState("0");
  const list = useRef<HTMLUListElement>(null);

  const active = new Set(bubbles.map(({ id }) => id));
  const pool = things.filter(({ id }) => !removed.has(id));
  const spares = pool.filter(({ id }) => !active.has(id));
  const filled = fillCollage(bubbles, spares, density, round);
  const { state } = fitCollage(bubbles, density);
  const setBubbles = (next: CollageBubble[]) => onChange({ density, bubbles: next });

  const remove = (id: string, index: number) => {
    setBubbles(bubbles.filter((bubble) => bubble.id !== id));
    setRemoved(new Set([...removed, id]));
    // Keeps keyboard focus in the list instead of losing it with the button.
    requestAnimationFrame(() => {
      const buttons = list.current?.querySelectorAll<HTMLElement>("[data-remove]");
      (buttons?.[Math.min(index, buttons.length - 1)] ?? list.current)?.focus();
    });
  };
  const edit = (id: string, text: string) => {
    setBubbles(bubbles.map((bubble) => (bubble.id === id ? { ...bubble, text } : bubble)));
    if (!own.has(id)) setOwn(new Set([...own, id]));
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    const text = cleanLine(draft, CARD_LIMITS.bubble).trim();
    if (!text) return;
    const id = `own-${added}`;
    setAdded(added + 1);
    setOwn(new Set([...own, id]));
    setBubbles([...bubbles, { id, text, person: Number(sender) }]);
    setDraft("");
  };
  const shuffleAll = () => {
    const kept = bubbles.filter(({ id }) => own.has(id));
    setBubbles(fillCollage(kept, shuffle(pool, round + 1), density, round + 1));
    setRound(round + 1);
  };
  const changeDensity = (next: CollageDensity) =>
    onChange({ density: next, bubbles: fillCollage(trimCollage(bubbles, next, new Set(own)), spares, next) });

  return (
    <div className="grid gap-5">
      <Choices legend="How full?" options={DENSITY_CHOICES} value={density} onChange={changeDensity} />

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={shuffleAll} disabled={pool.length === 0}>
          <Shuffle aria-hidden="true" /> Shuffle
        </Button>
        <Button variant="outline" onClick={() => setBubbles(filled)} disabled={filled.length === bubbles.length}>
          <Sparkles aria-hidden="true" /> Fill the gaps
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {bubbles.length} on the card, {spares.length} spare
        </p>
      </div>

      <p role="status" className="rounded-xl bg-blush px-4 py-3 text-sm text-secondary-foreground empty:hidden">
        {WARNINGS[state]}
      </p>
      {things.length < DENSITIES.minimal.count && (
        <p className="text-sm text-muted-foreground">
          We only found {things.length} in this chat. Add a few of your own to fill the card.
        </p>
      )}

      <form onSubmit={add} className="grid gap-3 rounded-2xl border bg-background p-4">
        <label className="text-sm font-semibold" htmlFor="new-bubble">
          Add your own
        </label>
        <div className="flex gap-2">
          <input
            id="new-bubble"
            className={FIELD}
            value={draft}
            placeholder="i love…"
            autoComplete="off"
            onChange={({ target }) => setDraft(cleanLine(target.value, CARD_LIMITS.bubble))}
          />
          <Button type="submit" disabled={!draft.trim()}>
            <Plus aria-hidden="true" /> Add
          </Button>
        </div>
        {people.length > 1 && (
          <Choices
            legend="Who says it?"
            options={people.map((label, i) => ({ value: String(i), label }))}
            value={sender}
            onChange={setSender}
          />
        )}
      </form>

      <ul ref={list} tabIndex={-1} aria-label="Bubbles on the card" className="grid max-h-96 gap-2 overflow-y-auto rounded-xl p-1 outline-none">
        {bubbles.map((bubble, index) => (
          <BubbleRow
            key={bubble.id}
            bubble={bubble}
            sender={people[bubble.person] ?? ""}
            onEdit={(text) => edit(bubble.id, text)}
            onRemove={() => remove(bubble.id, index)}
          />
        ))}
      </ul>
    </div>
  );
}
