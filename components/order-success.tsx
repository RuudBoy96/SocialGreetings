"use client";

import { useEffect, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { formatPrice } from "@/lib/pricing";

type OrderStatus = "awaiting-payment" | "paid" | "printing" | "printed" | "print-failed";

const confirmed = (status: string | undefined): status is OrderStatus =>
  status === "paid" || status === "printing" || status === "printed" || status === "print-failed";

function message(status: OrderStatus, total: number | null) {
  const paid = `Payment is confirmed${total !== null ? ` for ${formatPrice(total)}` : ""}.`;
  if (status === "print-failed") {
    return `${paid} Printing has not started yet. We are looking into it, and you can still download the PDF keepsake.`;
  }
  if (status === "printed") {
    return `${paid} Your card has been sent to print. You can download the PDF keepsake now.`;
  }
  return `${paid} Your card is being sent to print. You can download the PDF keepsake now.`;
}

export function OrderSuccess({ orderId, token }: { orderId: string; token: string }) {
  const [status, setStatus] = useState<"loading" | "waiting" | "missing" | OrderStatus>(
    orderId && token ? "loading" : "missing",
  );
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    if (!orderId || !token) return;
    let current = true;
    let tries = 0;
    const load = () => {
      fetch(`/api/orders/${orderId}?token=${encodeURIComponent(token)}`)
        .then(async (response) => {
          const body = (await response.json()) as { status?: string; total?: number };
          if (!current) return;
          if (!response.ok) {
            setStatus("missing");
            return;
          }
          setTotal(body.total ?? null);
          if (confirmed(body.status)) {
            setStatus(body.status);
            if ((body.status === "paid" || body.status === "printing") && tries < 8) {
              tries += 1;
              window.setTimeout(load, 700);
            }
            return;
          }
          setStatus("waiting");
        })
        .catch(() => current && setStatus("missing"));
    };
    load();
    return () => {
      current = false;
    };
  }, [orderId, token]);

  if (status === "loading") return <p role="status">Checking your order…</p>;
  if (!confirmed(status)) {
    return (
      <div className="grid gap-3">
        <h1 className="font-serif text-4xl font-medium text-primary">Order not confirmed</h1>
        <p className="text-muted-foreground">
          {status === "waiting"
            ? "Payment has not been confirmed yet. If you have just paid, wait a moment and refresh."
            : "This order link is missing or no longer valid."}
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <h1 className="font-serif text-4xl font-medium text-primary">Thank you</h1>
      <p className="text-muted-foreground">{message(status, total)}</p>
      <a
        className={buttonVariants()}
        href={`/api/orders/${orderId}/keepsake?token=${encodeURIComponent(token)}`}
      >
        Download the PDF keepsake
      </a>
    </div>
  );
}
