"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import type { CardDesign } from "@/lib/card/types";
import { asPages, PRODIGI_7X5 } from "@/lib/print/formats";
import { exportCard } from "@/lib/print/export-card";
import {
  formatPrice,
  priceCard,
  type PhysicalUpgrade,
} from "@/lib/pricing";
import type { ChatStats } from "@/lib/stats/types";
import { keepOfferedExtras } from "@/lib/studio/setup";

import { FIELD } from "./options";

async function upload(kind: "print" | "keepsake", file: Blob): Promise<string> {
  const form = new FormData();
  form.set("kind", kind);
  form.set("file", file, kind === "print" ? "card.jpg" : "keepsake.pdf");
  const response = await fetch("/api/artwork", { method: "POST", body: form });
  const body = (await response.json()) as { id?: string; error?: string };
  if (!response.ok || !body.id) throw new Error(body.error || "The card image could not be saved.");
  return body.id;
}

export function CheckoutPanel({
  design,
  stats,
  onBack,
}: {
  design: CardDesign;
  stats: ChatStats;
  onBack: () => void;
}) {
  const router = useRouter();
  const [upgrades, setUpgrades] = useState<PhysicalUpgrade[]>([]);
  const [offered, setOffered] = useState<{ id: PhysicalUpgrade; name: string; pence: number | null }[]>([]);
  const [mockPayment, setMockPayment] = useState(true);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/checkout/options")
      .then(async (response) => {
        const body = (await response.json()) as {
          upgrades?: { id: PhysicalUpgrade; name: string; pence: number | null }[];
          mockPayment?: boolean;
          blocked?: string | null;
        };
        setOffered(body.upgrades ?? []);
        setMockPayment(body.mockPayment !== false);
        setBlocked(body.blocked ?? null);
      })
      .catch(() => setError("Checkout options could not be loaded."));
  }, []);
  const options = {
    front: design.front,
    insideStatsPage: design.insideStatsPage,
    extras: keepOfferedExtras(design.extras, stats),
    express: upgrades.includes("express"),
  };
  const priced = priceCard(options);

  const toggle = (upgrade: PhysicalUpgrade, checked: boolean) => {
    setUpgrades((current) => (checked ? [...current, upgrade] : current.filter((item) => item !== upgrade)));
  };

  const pay = async (form: HTMLFormElement) => {
    setBusy(true);
    setError(null);
    try {
      const data = new FormData(form);
      const [print] = await exportCard({ design, stats, format: PRODIGI_7X5, type: "jpeg" });
      const [keepsake] = await exportCard({ design, stats, format: asPages(PRODIGI_7X5), type: "pdf" });
      if (!print || !keepsake) throw new Error("The card image could not be made.");
      const artworkId = await upload("print", print);
      const keepsakeId = await upload("keepsake", keepsake);
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consent: data.get("consent") === "on",
          artworkId,
          keepsakeId,
          upgrades,
          options: {
            front: design.front,
            insideStatsPage: design.insideStatsPage,
            extras: options.extras,
          },
          email: data.get("email"),
          address: {
            name: data.get("name"),
            line1: data.get("line1"),
            line2: data.get("line2"),
            city: data.get("city"),
            postcode: data.get("postcode"),
            country: "GB",
          },
        }),
      });
      const body = (await response.json()) as {
        mode?: string;
        url?: string;
        orderId?: string;
        token?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(body.error || "Checkout could not be started.");
      if (body.mode === "stripe" && body.url) {
        window.location.assign(body.url);
        return;
      }
      if (body.mode === "mock" && body.orderId && body.token) {
        const paid = await fetch("/api/checkout/mock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: body.orderId, token: body.token }),
        });
        const paidBody = (await paid.json()) as { error?: string };
        if (!paid.ok) throw new Error(paidBody.error || "The mock payment could not be completed.");
        router.push(`/order/success?order=${body.orderId}&token=${body.token}`);
        return;
      }
      throw new Error("Checkout could not be started.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Checkout could not be started.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="mx-auto grid max-w-2xl gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void pay(event.currentTarget);
      }}
    >
      <div>
        <h2 className="font-serif text-2xl font-medium">Checkout</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The finished card picture is sent for printing. Your chat file stays on this device. The delivery
          address goes to the payment provider and the print partner. Your email is used for the order
          confirmation.
        </p>
      </div>

      <fieldset className="grid gap-3 rounded-2xl border bg-card p-5">
        <legend className="font-serif text-xl font-medium">Delivery and extras</legend>
        {offered.map((upgrade) => {
          const available = upgrade.pence !== null;
          return (
            <label key={upgrade.id} className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-1 size-4 accent-primary"
                disabled={!available}
                checked={upgrades.includes(upgrade.id)}
                onChange={({ target }) => toggle(upgrade.id, target.checked)}
              />
              <span>
                <span className="font-semibold">{upgrade.name}</span>
                <span className="block text-muted-foreground">
                  {available && upgrade.pence !== null
                    ? `+${formatPrice(upgrade.pence)}`
                    : "Shown for testing, and not on sale yet."}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>

      <fieldset className="grid gap-3 rounded-2xl border bg-card p-5">
        <legend className="font-serif text-xl font-medium">UK delivery address</legend>
        <label className="grid gap-2 text-sm font-semibold">
          Email
          <input className={FIELD} name="email" type="email" autoComplete="email" required />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Name
          <input className={FIELD} name="name" autoComplete="name" required />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Address line 1
          <input className={FIELD} name="line1" autoComplete="address-line1" required />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Address line 2
          <input className={FIELD} name="line2" autoComplete="address-line2" />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Town or city
          <input className={FIELD} name="city" autoComplete="address-level2" required />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Postcode
          <input className={FIELD} name="postcode" autoComplete="postal-code" required />
        </label>
      </fieldset>

      <dl className="grid gap-2 rounded-2xl border bg-card p-5">
        {priced.lines.map((line) => (
          <div key={line.id} className="flex justify-between gap-4 text-sm">
            <dt>{line.name}</dt>
            <dd>{formatPrice(line.pence)}</dd>
          </div>
        ))}
        <div className="mt-2 flex justify-between border-t pt-3 text-lg font-semibold">
          <dt>Total</dt>
          <dd>{formatPrice(priced.total)}</dd>
        </div>
      </dl>

      <label className="flex items-start gap-3 text-sm">
        <input className="mt-1 size-4 accent-primary" type="checkbox" name="consent" required />
        <span>
          I agree that the card picture may be sent to the print partner, and the delivery address and email
          may be sent to the payment provider and the print partner.
        </span>
      </label>

      {blocked && (
        <p role="status" className="rounded-xl border px-4 py-3 text-sm">
          {blocked}
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="outline" disabled={busy} onClick={onBack}>
          Back to the card
        </Button>
        <Button type="submit" disabled={busy || Boolean(blocked)}>
          {busy ? "Preparing your card…" : mockPayment ? "Pay with a mock payment" : "Pay"}
        </Button>
      </div>
    </form>
  );
}
