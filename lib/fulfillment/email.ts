import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import type { Order } from "@/lib/orders/store";
import { formatPrice } from "@/lib/pricing";

interface Message {
  to: string;
  subject: string;
  text: string;
}

async function deliver(message: Message): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (key && from) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error("The email could not be sent.");
    return;
  }
  const folder = path.join(process.cwd(), ".data", "mail");
  await mkdir(folder, { recursive: true });
  const file = `${Date.now()}-${message.subject.replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}.json`;
  await writeFile(path.join(folder, file), JSON.stringify(message));
  console.info(`Email written for development: ${message.subject}`);
}

export async function sendContactMessage(input: { name: string; email: string; message: string }): Promise<void> {
  await deliver({
    to: process.env.ADMIN_EMAIL || "admin@localhost",
    subject: "A message from the Social Greetings contact form",
    text: [`From: ${input.name} <${input.email}>`, "", input.message].join("\n"),
  });
}

export async function sendOrderConfirmation(order: Order): Promise<void> {
  if (!order.email) return;
  await deliver({
    to: order.email,
    subject: "Your Social Greetings card is being printed",
    text: [
      "Thank you for your order.",
      `We have your payment of ${formatPrice(order.total)}.`,
      "Your card is being printed and posted to the delivery address.",
      `Order ${order.id}.`,
    ].join("\n"),
  });
}

export async function sendPrintFailure(order: Order): Promise<void> {
  if (order.email) {
    await deliver({
      to: order.email,
      subject: "We are checking your Social Greetings order",
      text: [
        "Payment for your card is confirmed.",
        "Printing has not started yet. We are looking into it and will print the card as soon as we can.",
        `Order ${order.id}.`,
      ].join("\n"),
    });
  }
  const admin = process.env.ADMIN_EMAIL;
  if (!admin) return;
  await deliver({
    to: admin,
    subject: "A Social Greetings print failed",
    text: `Order ${order.id} could not be printed. ${order.printError || "No further detail."}`,
  });
}
