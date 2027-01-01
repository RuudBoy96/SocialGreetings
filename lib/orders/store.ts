import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { Redis } from "@upstash/redis";

import type { PriceLine, PricedOptions } from "@/lib/pricing";

import type { DeliveryAddress } from "./validate";

export type OrderStatus = "awaiting-payment" | "paid";

export interface Order {
  id: string;
  status: OrderStatus;
  artworkId: string;
  keepsakeId: string;
  options: PricedOptions;
  lines: PriceLine[];
  total: number;
  address: DeliveryAddress;
  stripeSessionId?: string;
  createdAt: string;
  paidAt?: string;
}

const memory = new Map<string, Order>();

function redis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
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
    return;
  }
  await mkdir(folder(), { recursive: true });
  await writeFile(path.join(folder(), `${order.id}.json`), JSON.stringify(order));
}

export async function readOrder(id: string): Promise<Order | null> {
  if (!/^[a-f0-9]{32}$/.test(id)) return null;
  const cached = memory.get(id);
  if (cached) return cached;
  const client = redis();
  if (client) {
    const order = await client.get<Order>(`order:${id}`);
    if (order) memory.set(id, order);
    return order ?? null;
  }
  try {
    const order = JSON.parse(await readFile(path.join(folder(), `${id}.json`), "utf8")) as Order;
    memory.set(id, order);
    return order;
  } catch {
    return null;
  }
}

/** Marks an order paid once. A repeated webhook leaves the first payment in place. */
export async function markPaid(id: string, stripeSessionId?: string): Promise<Order | null> {
  const order = await readOrder(id);
  if (!order) return null;
  if (order.status === "paid") return order;
  const paid: Order = {
    ...order,
    status: "paid",
    paidAt: new Date().toISOString(),
    stripeSessionId: stripeSessionId ?? order.stripeSessionId,
  };
  await saveOrder(paid);
  return paid;
}
