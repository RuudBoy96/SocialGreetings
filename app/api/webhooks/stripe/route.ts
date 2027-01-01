import { NextResponse } from "next/server";
import Stripe from "stripe";

import { fulfillOrder } from "@/lib/fulfillment/fulfill";
import { markPaid, readOrder } from "@/lib/orders/store";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!secret || !key) return NextResponse.json({ error: "Webhook is not configured." }, { status: 503 });

  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature." }, { status: 400 });

  const stripe = new Stripe(key);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;
    if (orderId && session.payment_status === "paid") {
      const order = await readOrder(orderId);
      if (order && (!order.stripeSessionId || order.stripeSessionId === session.id)) {
        await markPaid(orderId, session.id, session.customer_details?.email ?? undefined);
        await fulfillOrder(orderId);
      }
    }
  }
  return NextResponse.json({ received: true });
}
