import type { Metadata } from "next";

import { Studio } from "@/components/studio/studio";

export const metadata: Metadata = {
  title: "Create your card",
  // Not open to customers until they can use their own chat.
  robots: { index: false },
};

export default function CreatePage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <h1 className="font-serif text-4xl font-medium tracking-tight text-primary">Create your card</h1>
      <p className="mt-2 mb-8 text-muted-foreground">This is a made-up sample chat. Using your own is coming soon.</p>
      <Studio />
    </div>
  );
}
