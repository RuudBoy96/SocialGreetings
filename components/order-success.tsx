"use client";

import { useEffect, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { formatPrice } from "@/lib/pricing";

export function OrderSuccess({ orderId, token }: { orderId: string; token: string }) {
  const [status, setStatus] = useState<"loading" | "paid" | "waiting" | "missing">(
    orderId && token ? "loading" : "missing",
  );
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    if (!orderId || !token) return;
    let current = true;
    fetch(`/api/orders/${orderId}?token=${encodeURIComponent(token)}`)
      .then(async (response) => {
        const body = (await response.json()) as { status?: string; total?: number };
        if (!current) return;
        if (!response.ok) {
          setStatus("missing");
          return;
        }
        setTotal(body.total ?? null);
        setStatus(body.status === "paid" ? "paid" : "waiting");
      })
      .catch(() => current && setStatus("missing"));
    return () => {
      current = false;
    };
  }, [orderId, token]);

  if (status === "loading") return <p role="status">Checking your order…</p>;
  if (status !== "paid") {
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
      <p className="text-muted-foreground">
        Payment is confirmed{total !== null ? ` for ${formatPrice(total)}` : ""}. Printing comes next.
        You can download the PDF keepsake now.
      </p>
      <a
        className={buttonVariants()}
        href={`/api/orders/${orderId}/keepsake?token=${encodeURIComponent(token)}`}
      >
        Download the PDF keepsake
      </a>
    </div>
  );
}
