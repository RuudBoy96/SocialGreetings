import type { Metadata } from "next";

import { ContactForm } from "@/components/contact-form";
import { PageIntro } from "@/components/page-intro";

export const metadata: Metadata = {
  title: "Contact",
  description: "Ask Social Greetings about a card or an order.",
};

export default function ContactPage() {
  return (
    <div className="mx-auto grid max-w-2xl gap-8 px-5 py-16 sm:px-8">
      <PageIntro title="Contact">
        Ask about a card or an order. Please do not paste your chat into this form. The chat stays on your device.
      </PageIntro>
      <ContactForm />
    </div>
  );
}
