"use client";

import { useEffect, useRef, useState } from "react";

import type { CardDesign } from "@/lib/card/types";
import { type ChatClient, createChatClient } from "@/lib/chat/client";
import type { ChatSummary, OpenStage } from "@/lib/chat/protocol";
import { ChatError, CHAT_ERRORS } from "@/lib/parser/errors";
import type { DateOrder } from "@/lib/parser/types";
import type { SamplePlatform } from "@/lib/samples";
import type { AnalysisOptions, ChatStats, Person } from "@/lib/stats/types";
import { loadSamplePhoto, SAMPLE_PHOTO_FOR } from "@/lib/samples/photo";
import { startingDesign } from "@/lib/studio/setup";

import { CheckoutPanel } from "./checkout-panel";
import { ChatPickStep, DateOrderStep, PeopleStep } from "./setup-steps";
import { StudioEditor } from "./studio-editor";
import { UploadPanel } from "./upload-panel";

type Ready = {
  chat: ChatSummary;
  options: AnalysisOptions;
  stats: ChatStats;
  design: CardDesign;
};

const messageOf = (error: unknown) => (error instanceof ChatError ? error.message : CHAT_ERRORS.unexpected);

export function Studio() {
  const client = useRef<ChatClient | null>(null);
  const [stage, setStage] = useState<OpenStage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatSummary[] | null>(null);
  const [pending, setPending] = useState<ChatSummary | null>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [checkoutDesign, setCheckoutDesign] = useState<CardDesign | null>(null);

  const freshClient = () => {
    client.current?.dispose();
    client.current = createChatClient(setStage);
    return client.current;
  };

  useEffect(() => () => client.current?.dispose(), []);

  const openReady = async (chat: ChatSummary, people: Person[], sample = false) => {
    const worker = client.current;
    if (!worker) throw new ChatError("not-open");
    const ordered =
      sample && people.some((person) => person.name === SAMPLE_PHOTO_FOR)
        ? [...people].sort((a, b) => Number(b.name === SAMPLE_PHOTO_FOR) - Number(a.name === SAMPLE_PHOTO_FOR))
        : people;
    const options = { people: ordered };
    const stats = await worker.send("analyse", { chatId: chat.id, options });
    const design = startingDesign(chat, stats);
    if (sample && design.recipient === SAMPLE_PHOTO_FOR) design.photo = await loadSamplePhoto();
    setReady({ chat, options, stats, design });
    setPending(null);
    setChats(null);
  };

  const afterOpen = async (opened: ChatSummary[], sample = false) => {
    if (opened.some((chat) => chat.dateOrder && !chat.dateOrder.certain)) {
      setChats(opened);
      return;
    }
    if (opened.length > 1) {
      setChats(opened);
      return;
    }
    const [chat] = opened;
    if (!chat) throw new ChatError("no-messages");
    if (chat.needsPeople) {
      setPending(chat);
      setChats(null);
      return;
    }
    await openReady(chat, chat.suggestedPeople, sample);
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setStage("reading");
    try {
      await work();
    } catch (caught) {
      setError(messageOf(caught));
      setReady(null);
      setPending(null);
      setChats(null);
    } finally {
      setBusy(false);
      setStage(null);
    }
  };

  const onFiles = (files: File[]) =>
    run(async () => {
      const opened = await freshClient().send("open", { files });
      await afterOpen(opened);
    });

  const onSample = (platform: SamplePlatform) =>
    run(async () => {
      const opened = await freshClient().send("openSample", { platform });
      await afterOpen(opened, true);
    });

  const onDateOrder = (order: DateOrder) =>
    run(async () => {
      const worker = client.current;
      if (!worker) throw new ChatError("not-open");
      const opened = await worker.send("reopen", { hints: { dateOrder: order } });
      if (opened.length > 1) {
        setChats(opened);
        return;
      }
      const [chat] = opened;
      if (!chat) throw new ChatError("no-messages");
      if (chat.needsPeople) {
        setPending(chat);
        setChats(null);
        return;
      }
      await openReady(chat, chat.suggestedPeople);
    });

  const onPick = (chat: ChatSummary) =>
    run(async () => {
      if (chat.needsPeople) {
        setPending(chat);
        setChats(null);
        return;
      }
      await openReady(chat, chat.suggestedPeople);
    });

  const onPeople = (people: Person[]) =>
    run(async () => {
      if (!pending) throw new ChatError("not-open");
      await openReady(pending, people);
    });

  const onApply = async (options: AnalysisOptions) => {
    if (!ready || !client.current) return null;
    setUpdating(true);
    setUpdateError(null);
    try {
      const stats = await client.current.send("analyse", { chatId: ready.chat.id, options });
      setReady((current) => (current ? { ...current, options, stats } : current));
      return stats;
    } catch (caught) {
      setUpdateError(messageOf(caught));
      return null;
    } finally {
      setUpdating(false);
    }
  };

  const startOver = () => {
    client.current?.dispose();
    client.current = null;
    setReady(null);
    setPending(null);
    setChats(null);
    setError(null);
    setUpdateError(null);
    setCheckoutDesign(null);
  };

  if (ready && checkoutDesign) {
    return <CheckoutPanel design={checkoutDesign} stats={ready.stats} onBack={() => setCheckoutDesign(null)} />;
  }

  if (ready) {
    return (
      <StudioEditor
        key={ready.chat.id}
        stats={ready.stats}
        initial={ready.design}
        options={ready.options}
        updating={updating}
        updateError={updateError}
        onApply={onApply}
        onStartOver={startOver}
        onCheckout={(design) => {
          setReady((current) => (current ? { ...current, design } : current));
          setCheckoutDesign(design);
        }}
      />
    );
  }

  const uncertain = chats?.find((chat) => chat.dateOrder && !chat.dateOrder.certain)?.dateOrder;

  return (
    <div className="grid gap-6">
      {pending ? (
        <PeopleStep chat={pending} onConfirm={onPeople} />
      ) : chats && uncertain ? (
        <DateOrderStep guess={uncertain.order} onChoose={onDateOrder} />
      ) : chats && chats.length > 1 ? (
        <ChatPickStep chats={chats} onPick={onPick} />
      ) : (
        <UploadPanel busy={busy} stage={stage} error={error} onFiles={onFiles} onSample={onSample} />
      )}
      {(pending || chats) && (
        <div className="text-center">
          <button type="button" className="text-sm font-semibold text-primary underline-offset-4 hover:underline" onClick={startOver}>
            Choose a different file
          </button>
        </div>
      )}
      {busy && (pending || chats) && (
        <p role="status" className="text-center text-sm text-muted-foreground">
          Updating…
        </p>
      )}
    </div>
  );
}
