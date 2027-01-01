import type { Metadata } from "next";
import { cookies } from "next/headers";

import { Button } from "@/components/ui/button";
import { ADMIN_COOKIE, adminConfigured, adminSessionMatches } from "@/lib/admin/auth";
import { listOrders } from "@/lib/orders/store";

export const metadata: Metadata = {
  title: "Failed prints",
  robots: { index: false },
};

export default async function FailedPrintsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  if (!adminConfigured()) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16 sm:px-8">
        <h1 className="font-serif text-4xl font-medium text-primary">Failed prints</h1>
        <p className="mt-4 text-muted-foreground">This page opens when an admin password is configured.</p>
      </div>
    );
  }

  const signedIn = adminSessionMatches((await cookies()).get(ADMIN_COOKIE)?.value ?? "");
  if (!signedIn) {
    return (
      <div className="mx-auto grid max-w-md gap-4 px-5 py-16 sm:px-8">
        <h1 className="font-serif text-4xl font-medium text-primary">Failed prints</h1>
        <form action="/api/admin/login" method="post" className="grid gap-3">
          <label className="grid gap-2 text-sm font-semibold">
            Password
            <input
              className="h-11 rounded-xl border border-input bg-card px-3.5 text-base"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p role="alert">That password was not accepted.</p>}
          <Button type="submit">Open the queue</Button>
        </form>
      </div>
    );
  }

  const failed = (await listOrders())
    .filter((order) => order.status === "print-failed")
    .sort((a, b) => (b.paidAt || b.createdAt).localeCompare(a.paidAt || a.createdAt));

  return (
    <div className="mx-auto grid max-w-3xl gap-6 px-5 py-16 sm:px-8">
      <div>
        <h1 className="font-serif text-4xl font-medium text-primary">Failed prints</h1>
        <p className="mt-3 text-muted-foreground">
          {failed.length === 0 ? "No prints are waiting." : "Retry sends the same order to the printer again."}
        </p>
      </div>
      <ul className="grid gap-4">
        {failed.map((order) => (
          <li key={order.id} className="grid gap-3 rounded-2xl border bg-card p-5">
            <p className="font-semibold">Order {order.id}</p>
            <p className="text-sm text-muted-foreground">
              {order.address.name}, {order.address.city} {order.address.postcode}
            </p>
            <p className="text-sm">{order.printError || "Printing failed."}</p>
            <form action="/api/admin/retry" method="post">
              <input type="hidden" name="orderId" value={order.id} />
              <Button type="submit">Retry print</Button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
