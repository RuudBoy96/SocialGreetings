"use client";

import { type ReactNode, useRef, useState } from "react";

import { Card3DPreview, type CardView } from "@/components/Card3DPreview";
import { Choices } from "@/components/choices";
import { Button } from "@/components/ui/button";
import { fillCollage } from "@/lib/card/collage";
import { fitMessage } from "@/lib/card/message";
import { cleanLine, cleanMessage } from "@/lib/card/text";
import { CARD_LIMITS, type CardDesign, type CardFront, DEFAULT_PILLS, type ExtraStat } from "@/lib/card/types";
import { EXTRA_STAT_NAMES, formatPrice, priceCard, PRICES } from "@/lib/pricing";
import type { AnalysisOptions, ChatStats, DateRange } from "@/lib/stats/types";
import { keepOfferedExtras, offeredExtras, splitList } from "@/lib/studio/setup";

import { CollageEditor } from "./collage-editor";
import { FIELD, FRONT_CHOICES, THEME_CHOICES } from "./options";
import { PhotoPicker } from "./photo-picker";

const VIEWS: { value: CardView; label: string }[] = [
  { value: "front", label: "Front" },
  { value: "inside", label: "Inside" },
  { value: "back", label: "Back" },
];

const PANES = [
  { value: "card", label: "Card" },
  { value: "edit", label: "Edit" },
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 rounded-2xl border bg-card p-5 shadow-soft sm:p-6">
      <h2 className="font-serif text-xl font-medium">{title}</h2>
      {children}
    </section>
  );
}

export function StudioEditor({
  stats,
  initial,
  options,
  updating,
  updateError,
  onApply,
  onStartOver,
  onCheckout,
}: {
  stats: ChatStats;
  initial: CardDesign;
  options: AnalysisOptions;
  updating: boolean;
  updateError: string | null;
  onApply: (options: AnalysisOptions) => Promise<ChatStats | null>;
  onStartOver: () => void;
  onCheckout: (design: CardDesign) => void;
}) {
  const [design, setDesign] = useState(initial);
  const samplePhoto = useRef(initial.recipient === "Ella" ? initial.photo : undefined);
  const [view, setView] = useState<CardView>("front");
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [pane, setPane] = useState<(typeof PANES)[number]["value"]>("card");
  const [excludeWords, setExcludeWords] = useState((options.excludeWords ?? []).join(", "));
  const [excludeFrom, setExcludeFrom] = useState(options.excludeDates?.[0]?.from ?? "");
  const [excludeTo, setExcludeTo] = useState(options.excludeDates?.[0]?.to ?? "");
  const [addPetNames, setAddPetNames] = useState((options.addPetNames ?? []).join(", "));
  const [removePetNames, setRemovePetNames] = useState((options.removePetNames ?? []).join(", "));
  const change = (changes: Partial<CardDesign>) => setDesign((current) => ({ ...current, ...changes }));
  const priced = { ...design, extras: keepOfferedExtras(design.extras, stats) };
  const { lines, total } = priceCard(priced);
  const extras = offeredExtras(stats);
  const messageFits = fitMessage(design.message).fits;

  const changeFront = (front: CardFront) => {
    const isDefault = design.pill === DEFAULT_PILLS[design.front];
    change({ front, pill: isDefault ? DEFAULT_PILLS[front] : design.pill });
    setView("front");
  };

  const toggleExtra = (extra: ExtraStat, checked: boolean) => {
    const next = checked ? [...design.extras, extra] : design.extras.filter((item) => item !== extra);
    change({ extras: next });
    if (checked) setView("inside");
  };

  const applyFilters = async () => {
    const dates: DateRange[] =
      excludeFrom && excludeTo ? [{ from: excludeFrom, to: excludeTo }] : [];
    const next = await onApply({
      people: options.people,
      excludeWords: splitList(excludeWords),
      excludeDates: dates,
      addPetNames: splitList(addPetNames),
      removePetNames: splitList(removePetNames),
    });
    if (!next) return;
    setDesign((current) => {
      const recipientPerson = Math.min(current.recipientPerson, next.people.length - 1);
      const previousName = stats.people[current.recipientPerson];
      return {
        ...current,
        recipientPerson,
        recipient: current.recipient === previousName ? (next.people[recipientPerson] ?? current.recipient) : current.recipient,
        extras: keepOfferedExtras(current.extras, next),
        collage: {
          ...current.collage,
          bubbles: fillCollage([], next.loveThings, current.collage.density),
        },
      };
    });
  };

  return (
    <div className="grid gap-6 pb-28 lg:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {stats.messages.total.toLocaleString("en-GB")} messages between {stats.people.join(" and ")}
        </p>
        <Button type="button" variant="outline" onClick={onStartOver}>
          Open a different chat
        </Button>
      </div>

      <div className="lg:hidden">
        <Choices legend="Studio" hideLegend options={[...PANES]} value={pane} onChange={setPane} />
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div className={`min-w-0 lg:sticky lg:top-20 ${pane === "edit" ? "max-lg:hidden" : ""}`}>
          <Card3DPreview design={priced} stats={stats} view={view} onViewChange={setView} showSafeZone={showSafeZone} />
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

        <div className={`grid min-w-0 gap-5 ${pane === "card" ? "max-lg:hidden" : ""}`}>
          <Section title="Front of the card">
            <Choices legend="What should it show?" options={FRONT_CHOICES} value={design.front} onChange={changeFront} />
            <Choices legend="Style" options={THEME_CHOICES} value={design.theme} onChange={(theme) => change({ theme })} />
          </Section>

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
            <Choices
              legend="This card is for"
              options={stats.people.map((label, index) => ({ value: String(index), label }))}
              value={String(design.recipientPerson)}
              onChange={(value) => {
                const recipientPerson = Number(value);
                const recipient = stats.people[recipientPerson] ?? design.recipient;
                const photo =
                  recipient === "Ella" && !design.photo
                    ? samplePhoto.current
                    : design.photo === samplePhoto.current && recipient !== "Ella"
                      ? undefined
                      : design.photo;
                change({ recipientPerson, recipient, photo });
              }}
            />
            <label className="grid gap-2 text-sm font-semibold">
              Name on the card
              <input
                className={FIELD}
                value={design.recipient}
                autoComplete="off"
                onChange={({ target }) => change({ recipient: cleanLine(target.value, CARD_LIMITS.recipient) })}
              />
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              Label at the top
              <input
                className={FIELD}
                value={design.pill}
                autoComplete="off"
                onChange={({ target }) => change({ pill: cleanLine(target.value, CARD_LIMITS.pill) })}
              />
            </label>
            <PhotoPicker photo={design.photo} onChange={(photo) => change({ photo })} />
          </Section>

          <Section title="Leave things out">
            <p className="text-sm text-muted-foreground">
              These change the numbers on the card. Updating it refills the love bubbles from the chat.
              The chat itself stays on this device.
            </p>
            <label className="grid gap-2 text-sm font-semibold">
              Words or phrases to leave out
              <textarea
                className={`${FIELD} h-24 py-2`}
                value={excludeWords}
                onChange={({ target }) => setExcludeWords(target.value)}
                placeholder="One on each line, or separated by commas"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-semibold">
                Leave out dates from
                <input className={FIELD} type="date" value={excludeFrom} onChange={({ target }) => setExcludeFrom(target.value)} />
              </label>
              <label className="grid gap-2 text-sm font-semibold">
                to
                <input className={FIELD} type="date" value={excludeTo} onChange={({ target }) => setExcludeTo(target.value)} />
              </label>
            </div>
            <label className="grid gap-2 text-sm font-semibold">
              Extra pet names to count
              <input className={FIELD} value={addPetNames} onChange={({ target }) => setAddPetNames(target.value)} />
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              Pet names to ignore
              <input className={FIELD} value={removePetNames} onChange={({ target }) => setRemovePetNames(target.value)} />
            </label>
            {updateError && (
              <p role="alert" className="text-sm">
                {updateError}
              </p>
            )}
            <Button type="button" disabled={updating} onClick={applyFilters}>
              {updating ? "Updating the card…" : "Update the card"}
            </Button>
          </Section>

          <Section title="The message inside">
            <label className="grid gap-2 text-sm font-semibold">
              Greeting
              <input
                className={FIELD}
                value={design.message.greeting}
                onChange={({ target }) =>
                  change({ message: { ...design.message, greeting: cleanLine(target.value, CARD_LIMITS.greeting) } })
                }
              />
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              Message
              <textarea
                className={`${FIELD} h-36 py-2`}
                value={design.message.body}
                onChange={({ target }) =>
                  change({ message: { ...design.message, body: cleanMessage(target.value, CARD_LIMITS.body) } })
                }
              />
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              Sign-off
              <input
                className={FIELD}
                value={design.message.signOff}
                onChange={({ target }) =>
                  change({ message: { ...design.message, signOff: cleanLine(target.value, CARD_LIMITS.signOff) } })
                }
              />
            </label>
            {!messageFits && (
              <p role="status" className="text-sm">
                That message is too long to print. Shorten it a little.
              </p>
            )}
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
            {design.front === "love-collage" && design.insideStatsPage ? (
              <p className="text-sm text-muted-foreground">
                Extra stat bubbles cannot go on the same page as the Love Stats page.
              </p>
            ) : extras.length === 0 ? (
              <p className="text-sm text-muted-foreground">This chat does not have enough for the extra stats.</p>
            ) : (
              <fieldset className="grid gap-2">
                <legend className="text-sm font-semibold">Extra stat bubbles, {formatPrice(PRICES.extraStat)} each</legend>
                {extras.map((extra) => (
                  <label key={extra} className="flex h-11 cursor-pointer items-center gap-3 rounded-xl border px-3">
                    <input
                      type="checkbox"
                      checked={design.extras.includes(extra)}
                      onChange={({ target }) => toggleExtra(extra, target.checked)}
                      className="size-4 accent-primary"
                    />
                    <span className="text-sm font-medium">{EXTRA_STAT_NAMES[extra]}</span>
                  </label>
                ))}
              </fieldset>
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
                <dd>{formatPrice(total)}</dd>
              </div>
            </dl>
            <Button type="button" disabled={!messageFits} onClick={() => onCheckout(priced)}>
              Continue to checkout
            </Button>
          </Section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-5 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">Total</p>
          <div className="flex items-center gap-3">
            <p aria-live="polite" className="text-lg font-semibold">
              {formatPrice(total)}
            </p>
            <Button type="button" size="sm" disabled={!messageFits} onClick={() => onCheckout(priced)}>
              Checkout
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
