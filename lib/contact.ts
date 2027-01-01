const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ContactMessage {
  name: string;
  email: string;
  message: string;
}

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

export function readContact(body: unknown): ContactMessage | string {
  if (!body || typeof body !== "object") return "The message could not be read.";
  const input = body as Record<string, unknown>;
  const name = text(input.name, 80);
  const email = text(input.email, 120).toLowerCase();
  const message = typeof input.message === "string" ? input.message.trim().slice(0, 2000) : "";
  if (!name) return "Add your name.";
  if (!EMAIL.test(email)) return "Add an email address we can reply to.";
  if (message.length < 10) return "Write a little more, so we know how to help.";
  return { name, email, message };
}
