import { NextResponse } from "next/server";

import { artworkTokenMatches, readArtwork } from "@/lib/storage/artwork";

/** The print partner downloads the finished card from this signed link. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!artworkTokenMatches(id, token)) {
    return NextResponse.json({ error: "This print file could not be confirmed." }, { status: 403 });
  }
  const file = await readArtwork(id);
  if (!file || file.type !== "image/jpeg") {
    return NextResponse.json({ error: "This print file could not be found." }, { status: 404 });
  }
  return new NextResponse(Buffer.from(file.bytes), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
    },
  });
}
