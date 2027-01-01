import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { Redis } from "@upstash/redis";

import type { PriceLine, PricedOptions } from "@/lib/pricing";

import type { DeliveryAddress } from "./validate";

export type OrderStatus = "awaiting-payment" | "paid" | "printing" | "printed" | "print-failed";

export interface Order {
  id: string;
  status: OrderStatus;
  artworkId: string;
  keepsakeId: string;
  options: PricedOptions;
  lines: PriceLine[];
  total: number;
  address: DeliveryAddress;
  email: string;
  /** Sent to the printer so a repeated payment notice cannot print twice. */
  printKey: string;
  stripeSessionId?: string;
  providerOrderId?: string;
  printError?: string;
  createdAt: string;
  paidAt?: string;
  fulfilledAt?: string;
  confirmationSentAt?: string;
  failureEmailSentAt?: string;
}

const memory = new Map<string, Order>();

function redis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export function paymentConfirmed(status: OrderStatus): boolean {
  return status !== "awaiting-payment";
}

export function checkoutBlockedReason(): string | null {
  if (process.env.NODE_ENV === "production" && !redis()) {
    return "Checkout is not available until order storage is configured.";
  }
  if (!process.env.STRIPE_SECRET_KEY) return null;
  if (!process.env.STRIPE_WEBHOOK_SECRET) return "Checkout is not available until the payment webhook is configured.";
  return null;
}

function folder(): string {
  return path.join(process.cwd(), ".data", "orders");
}

export async function saveOrder(order: Order): Promise<void> {
  memory.set(order.id, order);
  const client = redis();
  if (client) {
    await client.set(`order:${order.id}`, order);
    await client.sadd("orders:ids", order.id);
    return;
  }
  await mkdir(folder(), { recursive: true });
  await writeFile(path.join(folder(), `${order.id}.json`), JSON.stringify(order));
}

export async function readOrder(id: string): Promise<Order | null> {
  if (!/^[a-f0-9]{32}$/.test(id)) return null;
  const client = redis();
  if (client) {
    const order = await client.get<Order>(`order:${id}`);
    if (order) memory.set(id, order);
    else memory.delete(id);
    return order ?? null;
  }
  try {
    const order = JSON.parse(await readFile(path.join(folder(), `${id}.json`), "utf8")) as Order;
    memory.set(id, order);
    return order;
  } catch {
    // Page renders and API routes can hold separate copies of this module, so the file is the local record.
    return memory.get(id) ?? null;
  }
}

export async function listOrders(): Promise<Order[]> {
  const client = redis();
  const ids = client
    ? ((await client.smembers("orders:ids")) as string[])
    : await readdir(folder())
        .then((names) => names.filter((name) => name.endsWith(".json")).map((name) => name.slice(0, -5)))
        .catch(() => [] as string[]);
  const orders = await Promise.all(ids.map((id) => readOrder(id)));
  return orders.filter((order): order is Order => order !== null);
}

export async function deleteOrder(id: string): Promise<void> {
  memory.delete(id);
  const client = redis();
  if (client) {
    await client.del(`order:${id}`);
    await client.srem("orders:ids", id);
    return;
  }
  await unlink(path.join(folder(), `${id}.json`)).catch(() => undefined);
}

/** Marks an order paid once. A repeated webhook leaves a later print status in place. */
export async function markPaid(id: string, stripeSessionId?: string, email?: string): Promise<Order | null> {
  const order = await readOrder(id);
  if (!order) return null;
  if (order.status !== "awaiting-payment") {
    if (email && !order.email) {
      const withEmail = { ...order, email };
      await saveOrder(withEmail);
      return withEmail;
    }
    return order;
  }
  const paid: Order = {
    ...order,
    status: "paid",
    paidAt: new Date().toISOString(),
    stripeSessionId: stripeSessionId ?? order.stripeSessionId,
    email: order.email || email || "",
  };
  await saveOrder(paid);
  return paid;
}

const localLocks = new Set<string>();

/** One print at a time for an order. Returns null when another request already holds the lock. */
export async function withPrintLock<T>(orderId: string, work: () => Promise<T>): Promise<T | null> {
  const client = redis();
  if (client) {
    const held = await client.set(`print-lock:${orderId}`, "1", { nx: true, ex: 120 });
    if (held !== "OK") return null;
    try {
      return await work();
    } finally {
      await client.del(`print-lock:${orderId}`);
    }
  }
  if (localLocks.has(orderId)) return null;
  localLocks.add(orderId);
  try {
    return await work();
  } finally {
    localLocks.delete(orderId);
  }
}
