import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { ADMIN_COOKIE, adminSessionMatches } from "@/lib/admin/auth";
import { retryFailedPrint } from "@/lib/fulfillment/fulfill";

export async function POST(request: Request) {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value ?? "";
  if (!adminSessionMatches(token)) {
    return NextResponse.redirect(new URL("/admin/failed", request.url), 303);
  }
  const form = await request.formData();
  const orderId = String(form.get("orderId") ?? "");
  await retryFailedPrint(orderId);
  return NextResponse.redirect(new URL("/admin/failed", request.url), 303);
}
