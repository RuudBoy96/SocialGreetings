import { NextResponse } from "next/server";

import { paymentConfirmed, readOrder } from "@/lib/orders/store";
import { artworkTokenMatches, readArtwork } from "@/lib/storage/artwork";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!artworkTokenMatches(id, token)) {
    return NextResponse.json({ error: "This order could not be confirmed." }, { status: 403 });
  }
  const order = await readOrder(id);
  if (!order || !paymentConfirmed(order.status)) {
    return NextResponse.json({ error: "The keepsake is available after payment." }, { status: 402 });
  }
  const file = await readArtwork(order.keepsakeId);
  if (!file) return NextResponse.json({ error: "The keepsake could not be found." }, { status: 404 });
  return new NextResponse(Buffer.from(file.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="social-greetings-keepsake.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
