"use client";

import { type ReactNode, useEffect, useState } from "react";

import { Card3DPreview, type CardView } from "@/components/Card3DPreview";
import { Choices } from "@/components/choices";
import { createChatClient } from "@/lib/chat/client";
import { fillCollage } from "@/lib/card/collage";
import { cleanLine } from "@/lib/card/text";
import { CARD_LIMITS, type CardDesign, type CardFront, DEFAULT_PILLS } from "@/lib/card/types";
import { formatPrice, priceCard, PRICES } from "@/lib/pricing";
import type { ChatStats } from "@/lib/stats/types";
import { STARTING_THEME } from "@/lib/themes";

import { CollageEditor } from "./collage-editor";
import { FIELD, FRONT_CHOICES, THEME_CHOICES } from "./options";
import { PhotoPicker } from "./photo-picker";

const VIEWS: { value: CardView; label: string }[] = [
  { value: "front", label: "Front" },
  { value: "inside", label: "Inside" },
  { value: "back", label: "Back" },
];

/** The worker reads the sample just as it will read a customer's chat. */
async function openSample(client: ReturnType<typeof createChatClient>) {
  const [chat] = await client.send("openSample", { platform: "whatsapp" });
  if (!chat) throw new Error("The sample chat is empty.");
  const stats = await client.send("analyse", { chatId: chat.id, options: { people: chat.suggestedPeople } });
  const recipientPerson = Math.max(0, stats.people.indexOf(chat.title));
  const recipient = stats.people[recipientPerson] ?? "";
  const design: CardDesign = {
    theme: STARTING_THEME[chat.platform],
    front: "stats",
    collage: { density: "balanced", bubbles: fillCollage([], stats.loveThings, "balanced") },
    insideStatsPage: false,
    recipient,
    recipientPerson,
    pill: DEFAULT_PILLS.stats,
    extras: [],
    message: { greeting: `Happy birthday, ${recipient}`, body: "Here’s to the next year of us.", signOff: "All my love xx" },
  };
  return { stats, design };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 rounded-2xl border bg-card p-5 shadow-soft sm:p-6">
      <h2 className="font-serif text-xl font-medium">{title}</h2>
      {children}
    </section>
  );
}

function Editor({ stats, initial }: { stats: ChatStats; initial: CardDesign }) {
  const [design, setDesign] = useState(initial);
  const [view, setView] = useState<CardView>("front");
  const [showSafeZone, setShowSafeZone] = useState(false);
  const change = (changes: Partial<CardDesign>) => setDesign((current) => ({ ...current, ...changes }));
  const { lines, total } = priceCard(design);

  const changeFront = (front: CardFront) => {
    // Keeps a label the person wrote, and swaps one they left alone.
    const isDefault = design.pill === DEFAULT_PILLS[design.front];
    change({ front, pill: isDefault ? DEFAULT_PILLS[front] : design.pill });
    setView("front");
  };

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1.1fr_1fr]">
      <div className="min-w-0 lg:sticky lg:top-20">
        <Card3DPreview design={design} stats={stats} view={view} onViewChange={setView} showSafeZone={showSafeZone} />
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
          <Choices legend="View" hideLegend options={VIEWS} value={view} onChange={setView} />
          <label className="inline-flex h-11 cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={showSafeZone}
              onChange={({ target }) => setShowSafeZone(target.checked)}
              className="size-4 accent-primary"
            />
            Show safe zone
          </label>
        </div>
      </div>

      <div className="grid min-w-0 gap-5">
        <Section title="Front of the card">
          <Choices legend="What should it show?" options={FRONT_CHOICES} value={design.front} onChange={changeFront} />
          <Choices legend="Style" options={THEME_CHOICES} value={design.theme} onChange={(theme) => change({ theme })} />
        </Section>

        {/* Hidden instead of removed, so edits are still there after a look at the other front. */}
        <div hidden={design.front !== "love-collage"}>
          <Section title="Things you love">
            <CollageEditor
              collage={design.collage}
              things={stats.loveThings}
              people={stats.people}
              onChange={(collage) => change({ collage })}
            />
          </Section>
        </div>

        <Section title="Who is it for?">
          <label className="grid gap-2 text-sm font-semibold">
            Name on the card
            <input
              className={FIELD}
              value={design.recipient}
              autoComplete="off"
              onChange={({ target }) => change({ recipient: cleanLine(target.value, CARD_LIMITS.recipient) })}
            />
          </label>
          <PhotoPicker onChange={(photo) => change({ photo })} />
        </Section>

        <Section title="Inside left page">
          {design.front === "stats" ? (
            <p className="text-sm text-muted-foreground">Your love stats are already on the front, at no extra cost.</p>
          ) : (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border p-4 has-checked:border-primary has-checked:ring-1 has-checked:ring-primary">
              <input
                type="checkbox"
                checked={design.insideStatsPage}
                onChange={({ target }) => {
                  change({ insideStatsPage: target.checked });
                  setView("inside");
                }}
                className="mt-1 size-4 accent-primary"
              />
              <span className="grid gap-1">
                <span className="font-semibold">
                  Add your Love Stats page inside (left panel) —{" "}
                  <span className="whitespace-nowrap">+{formatPrice(PRICES.insideStatsPage)}</span>
                </span>
                <span className="text-sm text-muted-foreground">
                  Messages together, the first “I love you”, the love stats, favourite emoji and the longest streak.
                </span>
              </span>
            </label>
          )}
        </Section>

        <Section title="Your total">
          <dl className="grid gap-2">
            {lines.map(({ id, name, pence }) => (
              <div key={id} className="flex justify-between gap-4 text-sm">
                <dt>{name}</dt>
                <dd>{formatPrice(pence)}</dd>
              </div>
            ))}
            <div className="mt-2 flex justify-between gap-4 border-t pt-3 text-lg font-semibold">
              <dt>Total</dt>
              <dd aria-live="polite">{formatPrice(total)}</dd>
            </div>
          </dl>
        </Section>
      </div>
    </div>
  );
}

export function Studio() {
  const [card, setCard] = useState<{ stats: ChatStats; design: CardDesign }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    const client = createChatClient();
    openSample(client).then(
      (opened) => current && setCard(opened),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
      client.dispose();
    };
  }, []);

  if (card) return <Editor stats={card.stats} initial={card.design} />;
  return (
    <p role="status" className="py-24 text-center text-muted-foreground">
      {failed ? "The card could not be opened. Please refresh the page to try again." : "Getting your card ready…"}
    </p>
  );
}
