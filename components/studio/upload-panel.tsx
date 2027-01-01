"use client";

import { Upload } from "lucide-react";
import { type DragEvent, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type { SamplePlatform } from "@/lib/samples";

const SAMPLE_LABELS: { platform: SamplePlatform; label: string }[] = [
  { platform: "whatsapp", label: "WhatsApp sample" },
  { platform: "messenger", label: "Messenger sample" },
];

export function UploadPanel({
  busy,
  stage,
  error,
  onFiles,
  onSample,
}: {
  busy: boolean;
  stage: string | null;
  error: string | null;
  onFiles: (files: File[]) => void;
  onSample: (platform: SamplePlatform) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const take = (list: FileList | null) => {
    if (!list || list.length === 0 || busy) return;
    onFiles([...list]);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    take(event.dataTransfer.files);
  };

  return (
    <div className="mx-auto grid max-w-2xl gap-6">
      <div
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`grid justify-items-center gap-4 rounded-2xl border border-dashed bg-card px-6 py-12 text-center shadow-soft ${dragging ? "border-primary bg-blush" : ""}`}
      >
        <span className="grid size-12 place-items-center rounded-full bg-blush text-secondary-foreground">
          <Upload aria-hidden="true" className="size-5" />
        </span>
        <div className="grid gap-2">
          <h2 className="font-serif text-2xl font-medium">Open your chat</h2>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            Choose a WhatsApp, Messenger, Instagram, Telegram or iMessage export. It is read on this
            device. The messages are never uploaded.
          </p>
        </div>
        <input
          ref={input}
          type="file"
          multiple
          accept=".txt,.json,.zip,text/plain,application/json,application/zip"
          className="sr-only"
          onChange={({ target }) => {
            take(target.files);
            target.value = "";
          }}
        />
        <Button type="button" disabled={busy} onClick={() => input.current?.click()}>
          Choose a chat file
        </Button>
        <p className="text-xs text-muted-foreground">.txt, .json or .zip, without photos or videos</p>
        <a href="/export" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
          How to export your chat
        </a>
      </div>

      <div className="grid gap-3">
        <p className="text-sm font-semibold">Or try a made-up chat</p>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_LABELS.map(({ platform, label }) => (
            <Button
              key={platform}
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => onSample(platform)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      {busy && (
        <p role="status" className="text-center text-sm text-muted-foreground">
          {stage === "sorting" ? "Sorting the messages…" : "Reading your chat…"}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
