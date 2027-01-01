import type { Order } from "@/lib/orders/store";
import { activeProvider } from "@/lib/orders/validate";
import { PROVIDER_UPGRADES, type PrintProvider } from "@/lib/pricing";

export const PRODIGI_CARD_SKU = "GLOBAL-GRE-MOH-7X5-DIR";

export interface PrintRequest {
  order: Order;
  assetUrl: string;
}

export interface PrintResult {
  providerOrderId: string;
}

let mockFailure = false;
let mockSubmissions = 0;

export function setMockPrintFailure(fail: boolean) {
  mockFailure = fail;
}

export function mockPrintCount() {
  return mockSubmissions;
}

export function resetMockPrints() {
  mockFailure = false;
  mockSubmissions = 0;
}

export function publicAssetBase(): string | null {
  const base = (process.env.PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  return base || null;
}

export function printingBlockedReason(): string | null {
  const provider = activeProvider();
  if (provider === "mock") return null;
  if (provider !== "prodigi") return "Printing is not available for this print partner yet.";
  if (!process.env.PRODIGI_API_KEY) return "Printing is not available until the print partner is configured.";
  const base = publicAssetBase();
  if (process.env.NODE_ENV === "production" && (!base || !base.startsWith("https://"))) {
    return "Printing is not available until the public site address is configured.";
  }
  return null;
}

export function unsupportedUpgrade(order: Order, provider: PrintProvider = activeProvider()): string | null {
  const allowed = PROVIDER_UPGRADES[provider];
  if (order.options.express && !allowed.includes("express")) return "Express delivery is not available for this card.";
  return null;
}

export function printAssetUrl(artworkId: string, token: string): string {
  const base = publicAssetBase() || "http://localhost:3000";
  return `${base}/api/print/${artworkId}?token=${encodeURIComponent(token)}`;
}

export function buildProdigiOrder(order: Order, assetUrl: string) {
  const address = order.address;
  return {
    merchantReference: order.id,
    idempotencyKey: order.printKey || order.id,
    shippingMethod: order.options.express ? "Express" : "Budget",
    recipient: {
      name: address.name,
      email: order.email,
      address: {
        line1: address.line1,
        line2: address.line2 || undefined,
        townOrCity: address.city,
        postalOrZipCode: address.postcode,
        countryCode: address.country,
      },
    },
    items: [
      {
        merchantReference: order.id,
        sku: PRODIGI_CARD_SKU,
        copies: 1,
        sizing: "fillPrintArea",
        assets: [{ printArea: "default", url: assetUrl }],
      },
    ],
  };
}

function prodigiBaseUrl() {
  return process.env.PRODIGI_SANDBOX === "false" ? "https://api.prodigi.com" : "https://api.sandbox.prodigi.com";
}

async function submitMock(): Promise<PrintResult> {
  mockSubmissions += 1;
  if (mockFailure || process.env.MOCK_PRINT_FAIL === "1") throw new Error("The mock printer refused the card.");
  return { providerOrderId: `mock-${mockSubmissions}` };
}

async function submitProdigi(request: PrintRequest): Promise<PrintResult> {
  const key = process.env.PRODIGI_API_KEY;
  if (!key) throw new Error("The print partner is not configured.");
  if (!request.assetUrl.startsWith("https://") && process.env.NODE_ENV === "production") {
    throw new Error("The print file needs a public address.");
  }
  const response = await fetch(`${prodigiBaseUrl()}/v4.0/Orders`, {
    method: "POST",
    headers: { "X-API-Key": key, "Content-Type": "application/json" },
    body: JSON.stringify(buildProdigiOrder(request.order, request.assetUrl)),
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await response.json().catch(() => null)) as {
    outcome?: string;
    order?: { id?: string };
  } | null;
  const providerOrderId = body?.order?.id;
  if (!response.ok || !providerOrderId) {
    throw new Error(body?.outcome ? `The print partner returned ${body.outcome}.` : "The print partner did not accept the card.");
  }
  return { providerOrderId };
}

async function submitStub(name: string): Promise<PrintResult> {
  throw new Error(`${name} is not connected yet.`);
}

export async function submitPrint(request: PrintRequest): Promise<PrintResult> {
  const provider = activeProvider();
  if (provider === "mock") return submitMock();
  if (provider === "prodigi") return submitProdigi(request);
  if (provider === "printful") return submitStub("Printful");
  if (provider === "papello") return submitStub("Papello");
  return submitStub("Stannp");
}
