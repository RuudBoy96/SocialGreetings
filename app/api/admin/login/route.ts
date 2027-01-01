import { NextResponse } from "next/server";

import { ADMIN_COOKIE, adminConfigured, adminPasswordMatches, adminSessionToken } from "@/lib/admin/auth";
import { allowRequest, clientKey } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  if (!allowRequest(clientKey(request, "admin"), 8, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Please wait before trying again." }, { status: 429 });
  }
  if (!adminConfigured()) {
    return NextResponse.json({ error: "The failed-print page is not configured." }, { status: 503 });
  }
  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  if (!adminPasswordMatches(password)) {
    return NextResponse.redirect(new URL("/admin/failed?error=1", request.url), 303);
  }
  const response = NextResponse.redirect(new URL("/admin/failed", request.url), 303);
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const secure = forwarded ? forwarded === "https" : new URL(request.url).protocol === "https:";
  response.cookies.set(ADMIN_COOKIE, adminSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return response;
}
