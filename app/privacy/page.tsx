import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How Social Greetings handles a chat file, a card image and an order.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <PageIntro title="Privacy">
        This is a draft and needs a legal review before launch.
      </PageIntro>
      <div className="mt-10 grid gap-8 leading-relaxed text-muted-foreground">
        <section>
          <h2 className="font-serif text-2xl font-medium text-primary">Your chat file</h2>
          <p className="mt-3">
            The chat export is read in your browser, on your device. The file itself is not uploaded. The page may
            use the counts and the short phrases needed to draw the card.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium text-primary">The card image</h2>
          <p className="mt-3">
            When you check out, the finished card picture is uploaded so it can be printed. A header photo, if you
            add one, leaves the device only as part of that finished picture.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium text-primary">Your order</h2>
          <p className="mt-3">
            The delivery address and email are used to take payment, print the card and tell you about the order.
            They are shared with the payment provider and the print partner for that purpose.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium text-primary">How long it is kept</h2>
          <p className="mt-3">
            An unpaid card picture is deleted after 24 hours. After payment, the card picture and the delivery
            address are deleted 30 days later.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium text-primary">Contact messages</h2>
          <p className="mt-3">
            If you use the contact form, your name, email and message are kept so the question can be answered.
          </p>
        </section>
      </div>
    </div>
  );
}
