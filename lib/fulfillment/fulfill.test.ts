import { afterEach, describe, expect, it } from "vitest";

import { saveOrder, readOrder, type Order } from "@/lib/orders/store";
import { readArtwork, saveArtwork } from "@/lib/storage/artwork";

import { cleanupExpired } from "./cleanup";
import { fulfillOrder, retryFailedPrint } from "./fulfill";
import { buildProdigiOrder, mockPrintCount, resetMockPrints, setMockPrintFailure, unsupportedUpgrade } from "./providers";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0x00]);
const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);

async function paidOrder(id: string, overrides: Partial<Order> = {}): Promise<Order> {
  const order: Order = {
    id,
    status: "paid",
    artworkId: await saveArtwork(jpeg, "print"),
    keepsakeId: await saveArtwork(pdf, "keepsake"),
    options: { front: "stats", insideStatsPage: false, extras: [] },
    lines: [{ id: "base", name: "Card with UK delivery", pence: 799 }],
    total: 799,
    address: {
      name: "Ella",
      line1: "1 High Street",
      line2: "",
      city: "Leeds",
      postcode: "LS1 1AA",
      country: "GB",
    },
    email: "ella@example.com",
    printKey: "f".repeat(32),
    createdAt: new Date().toISOString(),
    paidAt: new Date().toISOString(),
    ...overrides,
  };
  await saveOrder(order);
  return order;
}

afterEach(() => {
  resetMockPrints();
  delete process.env.FULFILLMENT_PROVIDER;
});

describe("fulfilment", () => {
  it("prints a paid order once when two requests arrive together", async () => {
    const order = await paidOrder("1".repeat(32));
    const [first, second] = await Promise.all([fulfillOrder(order.id), fulfillOrder(order.id)]);
    expect(first?.status === "printed" || second?.status === "printed").toBe(true);
    expect((await readOrder(order.id))?.providerOrderId).toMatch(/^mock-/);
    expect(mockPrintCount()).toBe(1);
    await fulfillOrder(order.id);
    expect(mockPrintCount()).toBe(1);
  });

  it("keeps a failed print for retry, then prints it once", async () => {
    const order = await paidOrder("2".repeat(32));
    setMockPrintFailure(true);
    const failed = await fulfillOrder(order.id);
    expect(failed?.status).toBe("print-failed");
    expect(failed?.printError).toMatch(/refused/);
    setMockPrintFailure(false);
    const retried = await retryFailedPrint(order.id);
    expect(retried?.status).toBe("printed");
    expect(mockPrintCount()).toBe(2);
  });

  it("builds a Prodigi order with one print file and Budget postage", async () => {
    const order = await paidOrder("3".repeat(32));
    const payload = buildProdigiOrder(order, "https://example.com/card.jpg");
    expect(payload.shippingMethod).toBe("Budget");
    expect(payload.idempotencyKey).toBe(order.printKey);
    expect(payload.items[0]).toMatchObject({
      sku: "GLOBAL-GRE-MOH-7X5-DIR",
      assets: [{ printArea: "default", url: "https://example.com/card.jpg" }],
    });
    expect(buildProdigiOrder({ ...order, options: { ...order.options, express: true } }, "https://example.com/card.jpg").shippingMethod).toBe(
      "Express",
    );
  });

  it("refuses an upgrade the active printer cannot make", async () => {
    process.env.FULFILLMENT_PROVIDER = "prodigi";
    const order = await paidOrder("4".repeat(32), { options: { front: "stats", insideStatsPage: false, extras: [], express: false } });
    expect(unsupportedUpgrade({ ...order, options: { ...order.options, express: true } }, "papello")).toMatch(/Express/);
  });

  it("records a stub printer as a failed print", async () => {
    process.env.FULFILLMENT_PROVIDER = "printful";
    const order = await paidOrder("5".repeat(32));
    const failed = await fulfillOrder(order.id);
    expect(failed?.status).toBe("print-failed");
    expect(failed?.printError).toMatch(/Printful/);
  });
});

describe("cleanup", () => {
  it("removes unpaid artwork after a day and clears a finished order after 30 days", async () => {
    const unpaid = await paidOrder("6".repeat(32), {
      status: "awaiting-payment",
      paidAt: undefined,
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    const printed = await paidOrder("7".repeat(32), {
      status: "printed",
      fulfilledAt: "2026-01-01T00:00:00.000Z",
      providerOrderId: "mock-kept",
    });
    const result = await cleanupExpired(Date.parse("2026-02-15T00:00:00.000Z"));
    expect(result.unpaid).toBeGreaterThanOrEqual(1);
    expect(await readOrder(unpaid.id)).toBeNull();
    expect(await readArtwork(unpaid.artworkId)).toBeNull();
    const kept = await readOrder(printed.id);
    expect(kept?.address.line1).toBe("");
    expect(kept?.email).toBe("");
    expect(await readArtwork(printed.artworkId)).toBeNull();
    expect(result.fulfilled).toBeGreaterThanOrEqual(1);
  });
});
