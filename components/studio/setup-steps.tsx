"use client";

import { type ReactNode, useState } from "react";

import { Choices } from "@/components/choices";
import { Button } from "@/components/ui/button";
import type { ChatSummary } from "@/lib/chat/protocol";
import type { DateOrder } from "@/lib/parser/types";
import type { Person } from "@/lib/stats/types";
import { defaultSides, peopleFromSides, type PersonSide, showDate } from "@/lib/studio/setup";

import { FIELD } from "./options";

const PLATFORM_NAMES: Record<ChatSummary["platform"], string> = {
  whatsapp: "WhatsApp",
  messenger: "Messenger",
  instagram: "Instagram",
  telegram: "Telegram",
  imessage: "iMessage",
};

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mx-auto grid max-w-2xl gap-5 rounded-2xl border bg-card p-6 shadow-soft">
      <h2 className="font-serif text-2xl font-medium">{title}</h2>
      {children}
    </section>
  );
}

export function DateOrderStep({
  guess,
  onChoose,
}: {
  guess: DateOrder;
  onChoose: (order: DateOrder) => void;
}) {
  return (
    <Step title="Which way round are the dates?">
      <p className="text-sm leading-relaxed text-muted-foreground">
        This export could be day-first or month-first. Choose the order that matches the chat.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={guess === "dmy" ? "default" : "outline"} onClick={() => onChoose("dmy")}>
          Day first, such as 31/01/2024
        </Button>
        <Button type="button" variant={guess === "mdy" ? "default" : "outline"} onClick={() => onChoose("mdy")}>
          Month first, such as 01/31/2024
        </Button>
      </div>
    </Step>
  );
}

export function ChatPickStep({
  chats,
  onPick,
}: {
  chats: ChatSummary[];
  onPick: (chat: ChatSummary) => void;
}) {
  return (
    <Step title="Which chat is the card from?">
      <ul className="grid gap-2">
        {chats.map((chat) => (
          <li key={chat.id}>
            <button
              type="button"
              onClick={() => onPick(chat)}
              className="grid w-full gap-1 rounded-xl border bg-background px-4 py-3 text-left hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="font-semibold">{chat.title}</span>
              <span className="text-sm text-muted-foreground">
                {PLATFORM_NAMES[chat.platform]} · {chat.messageCount.toLocaleString("en-GB")} messages ·{" "}
                {showDate(chat.firstDate)} to {showDate(chat.lastDate)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Step>
  );
}

const SIDE_CHOICES: { value: PersonSide; label: string }[] = [
  { value: 0, label: "Person 1" },
  { value: 1, label: "Person 2" },
  { value: "out", label: "Leave out" },
];

export function PeopleStep({
  chat,
  onConfirm,
}: {
  chat: ChatSummary;
  onConfirm: (people: Person[]) => void;
}) {
  const [sides, setSides] = useState(() => defaultSides(chat));
  const [names, setNames] = useState<[string, string]>([
    chat.senders[0]?.name ?? "",
    chat.senders[1]?.name ?? "",
  ]);
  const people = peopleFromSides(
    chat.senders.map(({ name }) => name),
    sides,
    names,
  );

  return (
    <Step title="Who is in this chat?">
      <p className="text-sm leading-relaxed text-muted-foreground">
        A card is for two people. Put each name on one side, or leave someone out. If one person
        changed their name, put both names on the same side.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {([0, 1] as const).map((side) => (
          <label key={side} className="grid gap-2 text-sm font-semibold">
            Name for person {side + 1}
            <input
              className={FIELD}
              value={names[side]}
              autoComplete="off"
              onChange={({ target }) =>
                setNames((current) => {
                  const next: [string, string] = [...current];
                  next[side] = target.value;
                  return next;
                })
              }
            />
          </label>
        ))}
      </div>
      <ul className="grid gap-3">
        {chat.senders.map((sender) => (
          <li key={sender.name} className="grid gap-2 rounded-xl border p-3">
            <p className="text-sm font-semibold">
              {sender.name}{" "}
              <span className="font-normal text-muted-foreground">
                {sender.messages.toLocaleString("en-GB")} messages
              </span>
            </p>
            <Choices
              legend={`Where ${sender.name} belongs`}
              hideLegend
              options={SIDE_CHOICES.map((choice) => ({ ...choice, value: String(choice.value) }))}
              value={String(sides[sender.name] ?? "out")}
              onChange={(value) =>
                setSides((current) => ({
                  ...current,
                  [sender.name]: value === "out" ? "out" : value === "0" ? 0 : 1,
                }))
              }
            />
          </li>
        ))}
      </ul>
      {!people && (
        <p role="alert" className="text-sm">
          Each person needs at least one name.
        </p>
      )}
      <Button type="button" disabled={!people} onClick={() => people && onConfirm(people)}>
        Use these people
      </Button>
    </Step>
  );
}
