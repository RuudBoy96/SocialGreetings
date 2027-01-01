import { describe, expect, it } from "vitest";

import { readCheckout } from "./validate";

const valid = {
  consent: true,
  artworkId: "art1",
  keepsakeId: "keep1",
  options: { front: "stats", inside: null, extras: ["golden-hour"] },
  upgrades: ["express"],
  address: {
    name: "Josh",
    line1: "1 High Street",
    city: "Leeds",
    postcode: "ls1 1aa",
    country: "GB",
  },
  email: "Josh@Example.com",
};

describe("readCheckout", () => {
  it("keeps the card choices and ignores a price sent by the browser", () => {
    const order = readCheckout({ ...valid, total: 1 });
    expect(order).toMatchObject({
      artworkId: "art1",
      options: { front: "stats", inside: null, extras: ["golden-hour"], express: true },
      address: { postcode: "LS1 1AA", country: "GB" },
      email: "josh@example.com",
    });
  });

  it("refuses an inside page that is not one of the choices", () => {
    expect(readCheckout({ ...valid, options: { ...valid.options, inside: "photo" } })).toMatch(/inside/);
  });

  it("refuses checkout without an email address", () => {
    expect(readCheckout({ ...valid, email: "not-an-email" })).toMatch(/email/);
  });

  it("refuses an upgrade that is not on sale", () => {
    expect(readCheckout({ ...valid, upgrades: ["heavy-stock"] })).toBe("That upgrade is not on sale yet.");
  });

  it("refuses an upgrade the print provider does not offer", () => {
    const previous = process.env.FULFILLMENT_PROVIDER;
    process.env.FULFILLMENT_PROVIDER = "prodigi";
    try {
      expect(readCheckout({ ...valid, upgrades: ["coloured-envelope"] })).toBe(
        "That upgrade is not available for this card.",
      );
    } finally {
      if (previous === undefined) delete process.env.FULFILLMENT_PROVIDER;
      else process.env.FULFILLMENT_PROVIDER = previous;
    }
  });

  it("refuses checkout without consent or a UK postcode", () => {
    expect(readCheckout({ ...valid, consent: false })).toMatch(/confirm/);
    expect(readCheckout({ ...valid, address: { ...valid.address, postcode: "10001" } })).toMatch(/postcode/);
  });
});
