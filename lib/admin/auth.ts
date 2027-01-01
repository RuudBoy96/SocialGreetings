import { createHmac, createHash, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "sg_admin";

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function adminPasswordMatches(password: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  return timingSafeEqual(digest(password), digest(expected));
}

export function adminSessionToken(): string {
  const secret = process.env.ORDER_SIGNING_SECRET || process.env.ADMIN_PASSWORD || "dev-admin";
  return createHmac("sha256", secret).update("admin-session").digest("hex");
}

export function adminSessionMatches(token: string): boolean {
  if (!adminConfigured() || !token) return false;
  const expected = Buffer.from(adminSessionToken());
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
