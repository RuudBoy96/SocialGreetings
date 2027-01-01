import {
  type Order,
  paymentConfirmed,
  readOrder,
  saveOrder,
  withPrintLock,
} from "@/lib/orders/store";
import { signArtwork } from "@/lib/storage/artwork";

import { sendOrderConfirmation, sendPrintFailure } from "./email";
import { printAssetUrl, submitPrint, unsupportedUpgrade } from "./providers";

async function noteFailure(order: Order, error: unknown): Promise<Order> {
  const failed: Order = {
    ...order,
    status: "print-failed",
    printError: error instanceof Error ? error.message : "Printing failed.",
  };
  await saveOrder(failed);
  if (!failed.failureEmailSentAt) {
    try {
      await sendPrintFailure(failed);
      const emailed = { ...failed, failureEmailSentAt: new Date().toISOString() };
      await saveOrder(emailed);
      return emailed;
    } catch {
      return failed;
    }
  }
  return failed;
}

/** Sends a paid order to the printer once. A second call leaves the first print in place. */
export async function fulfillOrder(id: string): Promise<Order | null> {
  const current = await readOrder(id);
  if (!current || !paymentConfirmed(current.status)) return current;
  if (current.providerOrderId || current.status === "printed") return current;

  const result = await withPrintLock(id, async () => {
    const order = await readOrder(id);
    if (!order || !paymentConfirmed(order.status)) return order;
    if (order.providerOrderId || order.status === "printed") return order;

    const blocked = unsupportedUpgrade(order);
    if (blocked) return noteFailure(order, new Error(blocked));

    const printing: Order = { ...order, status: "printing", printError: undefined };
    await saveOrder(printing);
    try {
      const printed = await submitPrint({
        order: printing,
        assetUrl: printAssetUrl(printing.artworkId, signArtwork(printing.artworkId)),
      });
      const done: Order = {
        ...printing,
        status: "printed",
        providerOrderId: printed.providerOrderId,
        fulfilledAt: new Date().toISOString(),
        printError: undefined,
      };
      await saveOrder(done);
      if (!done.confirmationSentAt) {
        try {
          await sendOrderConfirmation(done);
          const emailed = { ...done, confirmationSentAt: new Date().toISOString() };
          await saveOrder(emailed);
          return emailed;
        } catch {
          return done;
        }
      }
      return done;
    } catch (error) {
      return noteFailure(printing, error);
    }
  });

  return result ?? (await readOrder(id));
}

export async function retryFailedPrint(id: string): Promise<Order | null> {
  const order = await readOrder(id);
  if (!order || order.status !== "print-failed") return order;
  await saveOrder({ ...order, status: "paid", printError: undefined });
  return fulfillOrder(id);
}
