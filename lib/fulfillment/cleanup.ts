import { deleteOrder, listOrders, saveOrder } from "@/lib/orders/store";
import { deleteArtwork } from "@/lib/storage/artwork";

const UNPAID_MS = 24 * 60 * 60 * 1000;
const KEPT_MS = 30 * 24 * 60 * 60 * 1000;

const blankAddress = {
  name: "",
  line1: "",
  line2: "",
  city: "",
  postcode: "",
  country: "GB" as const,
};

/** Deletes unpaid artwork after a day, and artwork plus the address 30 days after payment. */
export async function cleanupExpired(now = Date.now()): Promise<{ unpaid: number; fulfilled: number }> {
  let unpaid = 0;
  let fulfilled = 0;
  for (const order of await listOrders()) {
    if (order.status === "awaiting-payment") {
      if (now - Date.parse(order.createdAt) < UNPAID_MS) continue;
      await deleteArtwork(order.artworkId);
      await deleteArtwork(order.keepsakeId);
      await deleteOrder(order.id);
      unpaid += 1;
      continue;
    }
    const keptFrom = order.fulfilledAt || order.paidAt;
    if (!keptFrom || now - Date.parse(keptFrom) < KEPT_MS) continue;
    if (!order.artworkId && !order.address.line1) continue;
    await deleteArtwork(order.artworkId);
    await deleteArtwork(order.keepsakeId);
    await saveOrder({
      ...order,
      artworkId: "",
      keepsakeId: "",
      address: blankAddress,
      email: "",
    });
    fulfilled += 1;
  }
  return { unpaid, fulfilled };
}
