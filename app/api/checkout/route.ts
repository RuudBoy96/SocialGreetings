import { randomBytes } from "node:crypto";

import { NextResponse } from "next/server";
import Stripe from "stripe";

import { printingBlockedReason } from "@/lib/fulfillment/providers";
import { checkoutBlockedReason, saveOrder } from "@/lib/orders/store";
import { readCheckout } from "@/lib/orders/validate";
import { priceCard } from "@/lib/pricing";
import { allowRequest, clientKey } from "@/lib/security/rate-limit";
import { readArtwork, signArtwork } from "@/lib/storage/artwork";

function siteUrl(request: Request): string {
  return process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
}

export async function POST(request: Request) {
  if (!allowRequest(clientKey(request, "checkout"), 10, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Please wait a few minutes before trying checkout again." }, { status: 429 });
  }
  const blocked = checkoutBlockedReason() ?? printingBlockedReason();
  if (blocked) return NextResponse.json({ error: blocked }, { status: 503 });

  const parsed = readCheckout(await request.json().catch(() => null));
  if (typeof parsed === "string") return NextResponse.json({ error: parsed }, { status: 400 });

  const [artwork, keepsake] = await Promise.all([readArtwork(parsed.artworkId), readArtwork(parsed.keepsakeId)]);
  if (!artwork || artwork.type !== "image/jpeg" || !keepsake || keepsake.type !== "application/pdf") {
    return NextResponse.json({ error: "The card image could not be found. Please try again." }, { status: 409 });
  }

  const priced = priceCard(parsed.options);
  const order = {
    id: randomBytes(16).toString("hex"),
    status: "awaiting-payment" as const,
    artworkId: parsed.artworkId,
    keepsakeId: parsed.keepsakeId,
    options: parsed.options,
    lines: priced.lines,
    total: priced.total,
    address: parsed.address,
    email: parsed.email,
    printKey: randomBytes(16).toString("hex"),
    createdAt: new Date().toISOString(),
  };
  await saveOrder(order);

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    return NextResponse.json({
      mode: "mock",
      orderId: order.id,
      token: signArtwork(order.id),
      total: order.total,
    });
  }

  const stripe = new Stripe(stripeKey);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    success_url: `${siteUrl(request)}/order/success?order=${order.id}&token=${signArtwork(order.id)}`,
    cancel_url: `${siteUrl(request)}/create`,
    line_items: priced.lines.map((line) => ({
      quantity: 1,
      price_data: {
        currency: "gbp",
        unit_amount: line.pence,
        product_data: { name: line.name },
      },
    })),
    metadata: { orderId: order.id },
    customer_email: order.email,
  });
  await saveOrder({ ...order, stripeSessionId: session.id });
  if (!session.url) return NextResponse.json({ error: "Checkout could not be started." }, { status: 502 });
  return NextResponse.json({ mode: "stripe", url: session.url, orderId: order.id });
}
