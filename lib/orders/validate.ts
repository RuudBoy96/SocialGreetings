import { EXTRA_STATS, INSIDE_PRINTS, type CardFront, type ExtraStat, type InsidePrint } from "@/lib/card/types";
import {
  PHYSICAL_UPGRADES,
  PRINT_PROVIDERS,
  PROVIDER_UPGRADES,
  type PhysicalUpgrade,
  type PricedOptions,
  type PrintProvider,
  UPGRADE_PRICES,
} from "@/lib/pricing";

export interface DeliveryAddress {
  name: string;
  line1: string;
  line2: string;
  city: string;
  postcode: string;
  country: "GB";
}

export interface CheckoutInput {
  artworkId: string;
  keepsakeId: string;
  options: PricedOptions;
  upgrades: PhysicalUpgrade[];
  address: DeliveryAddress;
  email: string;
}

const POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i;

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

export function activeProvider(): PrintProvider {
  const value = process.env.FULFILLMENT_PROVIDER;
  return PRINT_PROVIDERS.includes(value as PrintProvider) ? (value as PrintProvider) : "mock";
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function readCheckout(body: unknown): CheckoutInput | string {
  if (!body || typeof body !== "object") return "The order could not be read.";
  const input = body as Record<string, unknown>;
  if (input.consent !== true) return "Please confirm the card image and address may be sent for printing.";
  const artworkId = text(input.artworkId, 80);
  const keepsakeId = text(input.keepsakeId, 80);
  if (!artworkId || !keepsakeId) return "The card image is missing. Please try again.";

  const raw = input.options;
  if (!raw || typeof raw !== "object") return "The card choices could not be read.";
  const options = raw as Record<string, unknown>;
  const front = options.front;
  if (front !== "stats" && front !== "love-collage") return "Choose what the front of the card shows.";
  const extras = Array.isArray(options.extras)
    ? options.extras.filter((extra): extra is ExtraStat => EXTRA_STATS.includes(extra as ExtraStat))
    : [];
  const inside = options.inside;
  if (inside !== null && inside !== undefined && !INSIDE_PRINTS.includes(inside as InsidePrint)) {
    return "Choose what to print inside the card.";
  }
  const upgrades = Array.isArray(input.upgrades)
    ? input.upgrades.filter((upgrade): upgrade is PhysicalUpgrade =>
        PHYSICAL_UPGRADES.includes(upgrade as PhysicalUpgrade),
      )
    : [];

  const provider = activeProvider();
  for (const upgrade of upgrades) {
    if (!PROVIDER_UPGRADES[provider].includes(upgrade)) return "That upgrade is not available for this card.";
    if (UPGRADE_PRICES[upgrade] === null) return "That upgrade is not on sale yet.";
  }

  const addressRaw = input.address;
  if (!addressRaw || typeof addressRaw !== "object") return "Add a UK delivery address.";
  const address = addressRaw as Record<string, unknown>;
  const delivery: DeliveryAddress = {
    name: text(address.name, 80),
    line1: text(address.line1, 80),
    line2: text(address.line2, 80),
    city: text(address.city, 60),
    postcode: text(address.postcode, 12).toUpperCase(),
    country: "GB",
  };
  if (!delivery.name || !delivery.line1 || !delivery.city || !POSTCODE.test(delivery.postcode)) {
    return "Add a UK delivery address, including the postcode.";
  }
  if (address.country && address.country !== "GB") return "Delivery is to UK addresses only.";

  const email = text(input.email, 120).toLowerCase();
  if (!EMAIL.test(email)) return "Add an email address for the order confirmation.";

  return {
    artworkId,
    keepsakeId,
    upgrades,
    address: delivery,
    email,
    options: {
      front: front as CardFront,
      inside: INSIDE_PRINTS.includes(inside as InsidePrint) ? (inside as InsidePrint) : null,
      extras,
      express: upgrades.includes("express"),
    },
  };
}
