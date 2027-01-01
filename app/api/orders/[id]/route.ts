import { NextResponse } from "next/server";

import { paymentConfirmed, readOrder } from "@/lib/orders/store";
import { artworkTokenMatches } from "@/lib/storage/artwork";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!artworkTokenMatches(id, token)) {
    return NextResponse.json({ error: "This order could not be confirmed." }, { status: 403 });
  }
  const order = await readOrder(id);
  if (!order) return NextResponse.json({ error: "This order could not be found." }, { status: 404 });
  return NextResponse.json({
    id: order.id,
    status: order.status,
    total: order.total,
    lines: order.lines,
    keepsakeId: paymentConfirmed(order.status) ? order.keepsakeId : null,
  });
}
