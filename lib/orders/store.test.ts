import { describe, expect, it } from "vitest";

import { checkoutBlockedReason, markPaid, readOrder, saveOrder, type Order } from "./store";

const order = (id: string): Order => ({
  id,
  status: "awaiting-payment",
  artworkId: "a".repeat(32),
  keepsakeId: "b".repeat(32),
  options: { front: "stats", insideStatsPage: false, extras: [] },
  lines: [{ id: "base", name: "Card with UK delivery", pence: 799 }],
  total: 799,
  address: {
    name: "Josh",
    line1: "1 High Street",
    line2: "",
    city: "Leeds",
    postcode: "LS1 1AA",
    country: "GB",
  },
  createdAt: "2026-01-01T00:00:00.000Z",
});

describe("orders", () => {
  it("marks an order paid once", async () => {
    const id = "c".repeat(32);
    await saveOrder(order(id));
    const first = await markPaid(id, "cs_test");
    const second = await markPaid(id, "cs_other");
    expect(first?.status).toBe("paid");
    expect(second?.paidAt).toBe(first?.paidAt);
    expect((await readOrder(id))?.stripeSessionId).toBe("cs_test");
  });

  it("allows mock checkout outside production without Redis", () => {
    expect(checkoutBlockedReason()).toBeNull();
  });
});
