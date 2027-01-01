import type { Metadata } from "next";

import { OrderSuccess } from "@/components/order-success";

export const metadata: Metadata = {
  title: "Order confirmed",
  robots: { index: false },
};

export default async function OrderSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; token?: string }>;
}) {
  const { order = "", token = "" } = await searchParams;
  return (
    <div className="mx-auto max-w-2xl px-5 py-16 sm:px-8">
      <OrderSuccess orderId={order} token={token} />
    </div>
  );
}
