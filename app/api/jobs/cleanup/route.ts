import { NextResponse } from "next/server";

import { cleanupExpired } from "@/lib/fulfillment/cleanup";

function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  return header === `Bearer ${secret}`;
}

export async function POST(request: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ error: "The cleanup job is not configured." }, { status: 503 });
  }
  if (!authorised(request)) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  return NextResponse.json(await cleanupExpired());
}

export async function GET(request: Request) {
  return POST(request);
}
