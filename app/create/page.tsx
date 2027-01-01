import type { Metadata } from "next";

import { Studio } from "@/components/studio/studio";

export const metadata: Metadata = {
  title: "Create your card",
  description: "Open a chat export on your own device and turn it into a printed greeting card.",
};

export default function CreatePage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <h1 className="font-serif text-4xl font-medium tracking-tight text-primary">Create your card</h1>
      <p className="mt-2 mb-8 text-muted-foreground">
        Your chat is read on this device. Checkout comes later, so this page stops at the card and the total.
      </p>
      <Studio />
    </div>
  );
}
