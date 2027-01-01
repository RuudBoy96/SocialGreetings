import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";
import { formatPrice, PRICES } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Terms",
  description: "Draft terms for ordering a Social Greetings card.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <PageIntro title="Terms">
        This is a draft and needs a legal review before launch.
      </PageIntro>
      <div className="mt-10 grid gap-8 leading-relaxed text-muted-foreground">
        <section>
          <h2 className="font-serif text-2xl font-medium text-primary">The card</h2>
          <p className="mt-3">
            A card starts at {formatPrice(PRICES.base)}, including UK delivery. Optional extras are shown before
            you pay. The total is worked out again when the order is placed.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium text-primary">Delivery</h2>
          <p className="mt-3">
            Cards are posted to UK addresses. Express delivery is an optional extra and is not described as tracked
            unless the print partner confirms tracking.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium text-primary">Your content</h2>
          <p className="mt-3">
            You choose what goes on the card. Please only use a chat you are allowed to use, and do not include
            anything you would not want printed.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium text-primary">Printing</h2>
          <p className="mt-3">
            Payment confirms the order. If printing cannot start, the order is held and checked, and you are emailed.
          </p>
        </section>
      </div>
    </div>
  );
}
