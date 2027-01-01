import { NextResponse } from "next/server";

import { activeProvider } from "@/lib/orders/validate";
import { PROVIDER_UPGRADES, UPGRADE_NAMES, UPGRADE_PRICES } from "@/lib/pricing";

export async function GET() {
  const provider = activeProvider();
  return NextResponse.json({
    provider,
    mockPayment: !process.env.STRIPE_SECRET_KEY,
    upgrades: PROVIDER_UPGRADES[provider].map((id) => ({
      id,
      name: UPGRADE_NAMES[id],
      pence: UPGRADE_PRICES[id],
    })),
  });
}
