import { NextResponse } from "next/server";

import { printingBlockedReason } from "@/lib/fulfillment/providers";
import { checkoutBlockedReason } from "@/lib/orders/store";
import { activeProvider } from "@/lib/orders/validate";
import { PROVIDER_UPGRADES, UPGRADE_NAMES, UPGRADE_PRICES } from "@/lib/pricing";

export async function GET() {
  const provider = activeProvider();
  return NextResponse.json({
    provider,
    mockPayment: !process.env.STRIPE_SECRET_KEY,
    blocked: checkoutBlockedReason() ?? printingBlockedReason(),
    upgrades: PROVIDER_UPGRADES[provider].map((id) => ({
      id,
      name: UPGRADE_NAMES[id],
      pence: UPGRADE_PRICES[id],
    })),
  });
}
