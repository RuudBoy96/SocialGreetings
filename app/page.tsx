import { ChartColumn, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { CardShowcase } from "@/components/card-showcase";
import { buttonVariants } from "@/components/ui/button";
import { sampleCard } from "@/lib/samples/card";

const steps = [
  {
    icon: LockKeyhole,
    title: "Export and upload privately",
    body: "Save your chat as a file and open it here. It is read in your browser, on your own device.",
  },
  {
    icon: ChartColumn,
    title: "Choose the stats and message",
    body: "Pick the numbers and pet names that sum you two up, then write what goes inside.",
  },
  {
    icon: Mail,
    title: "We print and post it",
    body: "Your card is printed on heavy art card and sent straight to their door.",
  },
];

export default async function HomePage() {
  const card = await sampleCard();
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-14 pb-20 sm:px-8 sm:pt-20 lg:grid-cols-[1fr_1.1fr] lg:gap-8">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-blush px-4 py-2 text-sm font-semibold text-secondary-foreground">
            <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
            Your chat file never leaves your device
          </p>
          <h1 className="mt-7 max-w-4xl font-serif text-5xl leading-[1.04] font-medium tracking-tight text-primary sm:text-6xl xl:text-7xl">
            Your chats, made into a card{" "}
            <span className="underline decoration-terracotta decoration-4 underline-offset-8">
              worth keeping
            </span>
          </h1>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground">
            All the love yous, pet names and kisses you have sent each other,
            turned into a printed greeting card and posted to their door.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/create" className={buttonVariants({ size: "lg" })}>
              Make a card
            </Link>
            <a href="#how-it-works" className={buttonVariants({ size: "lg", variant: "outline" })}>
              See how it works
            </a>
          </div>
          <p className="mt-6 max-w-md text-sm leading-relaxed text-muted-foreground">
            Works with exports from WhatsApp, Messenger, Instagram, Telegram &amp; iMessage
          </p>
        </div>
        <CardShowcase {...card} />
      </section>

      <section
        id="how-it-works"
        aria-labelledby="how-it-works-title"
        className="scroll-mt-16 border-t bg-card"
      >
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
          <h2
            id="how-it-works-title"
            className="font-serif text-3xl font-medium tracking-tight text-primary sm:text-4xl"
          >
            Three steps, one lovely card
          </h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, body }, index) => (
              <li
                key={title}
                className="rounded-2xl border bg-background p-7 shadow-soft"
              >
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-full bg-blush text-secondary-foreground">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <span
                    aria-hidden="true"
                    className="font-serif text-3xl text-terracotta"
                  >
                    {index + 1}
                  </span>
                </div>
                <h3 className="mt-6 font-serif text-xl font-medium">{title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
