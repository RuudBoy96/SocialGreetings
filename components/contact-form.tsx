"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { FIELD } from "@/components/studio/options";

export function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <p role="status" className="rounded-2xl border bg-card p-6">
        Thank you. Your message has been sent.
      </p>
    );
  }

  return (
    <form
      className="grid gap-4 rounded-2xl border bg-card p-6"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        setBusy(true);
        setError(null);
        void fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: data.get("name"),
            email: data.get("email"),
            message: data.get("message"),
          }),
        })
          .then(async (response) => {
            const body = (await response.json()) as { error?: string };
            if (!response.ok) throw new Error(body.error || "The message could not be sent.");
            setSent(true);
          })
          .catch((caught: unknown) => {
            setError(caught instanceof Error ? caught.message : "The message could not be sent.");
          })
          .finally(() => setBusy(false));
      }}
    >
      <label className="grid gap-2 text-sm font-semibold">
        Name
        <input className={FIELD} name="name" autoComplete="name" required />
      </label>
      <label className="grid gap-2 text-sm font-semibold">
        Email
        <input className={FIELD} name="email" type="email" autoComplete="email" required />
      </label>
      <label className="grid gap-2 text-sm font-semibold">
        Message
        <textarea
          className="min-h-36 w-full rounded-xl border border-input bg-card px-3.5 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          name="message"
          required
          minLength={10}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
