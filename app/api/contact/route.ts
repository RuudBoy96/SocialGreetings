import { NextResponse } from "next/server";

import { readContact } from "@/lib/contact";
import { sendContactMessage } from "@/lib/fulfillment/email";
import { allowRequest, clientKey } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  if (!allowRequest(clientKey(request, "contact"), 5, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Please wait a few minutes before sending another message." }, { status: 429 });
  }
  const parsed = readContact(await request.json().catch(() => null));
  if (typeof parsed === "string") return NextResponse.json({ error: parsed }, { status: 400 });
  try {
    await sendContactMessage(parsed);
  } catch {
    return NextResponse.json({ error: "The message could not be sent. Please try again." }, { status: 502 });
  }
  return NextResponse.json({ sent: true });
}
