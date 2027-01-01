import { NextResponse } from "next/server";

import { fulfillOrder } from "@/lib/fulfillment/fulfill";
import { markPaid, readOrder } from "@/lib/orders/store";
import { artworkTokenMatches, signArtwork } from "@/lib/storage/artwork";

/** Completes a mock payment. It is refused as soon as Stripe is configured. */
export async function POST(request: Request) {
  if (process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: "Mock payment is switched off." }, { status: 404 });
  }
  const body = (await request.json().catch(() => null)) as { orderId?: string; token?: string } | null;
  const orderId = body?.orderId ?? "";
  const token = body?.token ?? "";
  if (!artworkTokenMatches(orderId, token)) {
    return NextResponse.json({ error: "This order could not be confirmed." }, { status: 403 });
  }
  const order = await readOrder(orderId);
  if (!order) return NextResponse.json({ error: "This order could not be found." }, { status: 404 });
  await markPaid(orderId);
  const printed = await fulfillOrder(orderId);
  return NextResponse.json({
    orderId,
    token: signArtwork(orderId),
    status: printed?.status ?? "paid",
    total: order.total,
  });
}
