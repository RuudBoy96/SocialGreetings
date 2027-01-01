import { NextResponse } from "next/server";

import { allowRequest, clientKey } from "@/lib/security/rate-limit";
import { saveArtwork, signArtwork } from "@/lib/storage/artwork";

export async function POST(request: Request) {
  if (!allowRequest(clientKey(request, "artwork"), 20, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Please wait a few minutes before uploading another card." }, { status: 429 });
  }
  const form = await request.formData();
  const kind = form.get("kind");
  const file = form.get("file");
  if ((kind !== "print" && kind !== "keepsake") || !(file instanceof File)) {
    return NextResponse.json({ error: "The card image could not be read." }, { status: 400 });
  }
  try {
    const id = await saveArtwork(new Uint8Array(await file.arrayBuffer()), kind);
    return NextResponse.json({ id, token: signArtwork(id) });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "type") return NextResponse.json({ error: "The card image was not the expected file type." }, { status: 400 });
    if (code === "size") return NextResponse.json({ error: "The card image is too large." }, { status: 400 });
    return NextResponse.json({ error: "The card image could not be saved. Card storage may not be configured." }, { status: 500 });
  }
}
