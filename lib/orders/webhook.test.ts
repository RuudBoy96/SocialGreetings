import { describe, expect, it } from "vitest";
import Stripe from "stripe";

describe("Stripe webhook signatures", () => {
  it("accepts a signed payload and rejects a changed one", () => {
    const stripe = new Stripe("sk_test_placeholder");
    const payload = JSON.stringify({ id: "evt_test", object: "event" });
    const secret = "whsec_test";
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
    expect(stripe.webhooks.constructEvent(payload, header, secret).id).toBe("evt_test");
    expect(() => stripe.webhooks.constructEvent(`${payload} `, header, secret)).toThrow();
  });
});
