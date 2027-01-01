import { ChartColumn, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { CardShowcase } from "@/components/card-showcase";
import { buttonVariants } from "@/components/ui/button";
import { formatPrice, PRICES } from "@/lib/pricing";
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

const extras = [
  { name: "Each extra stat", price: PRICES.extraStat },
  { name: "Love Stats page inside, with the Love messages front", price: PRICES.insideStatsPage },
  { name: "Express delivery", price: PRICES.express },
];

const sampleReviews = [
  {
    quote: "The card read like us. I kept it on the shelf.",
    name: "Sample review",
  },
  {
    quote: "I liked seeing the little phrases we actually send.",
    name: "Sample review",
  },
  {
    quote: "It arrived ready to give, which was the whole point.",
    name: "Sample review",
  },
];

export default async function HomePage() {
  const card = await sampleCard();
  const fromPrice = formatPrice(PRICES.base);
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
          <p className="mt-6 font-serif text-3xl font-medium text-primary">
            From {fromPrice}
            <span className="mt-1 block font-sans text-base font-normal text-muted-foreground">
              UK delivery included. No postage added at checkout.
            </span>
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/create" className={buttonVariants({ size: "lg" })}>
              Make a card from {fromPrice}
            </Link>
            <a href="#pricing" className={buttonVariants({ size: "lg", variant: "outline" })}>
              See the price
            </a>
          </div>
          <p className="mt-6 max-w-md text-sm leading-relaxed text-muted-foreground">
            Works with exports from WhatsApp, Messenger, Instagram, Telegram &amp; iMessage
          </p>
        </div>
        <CardShowcase {...card} />
      </section>

      <section
        id="pricing"
        aria-labelledby="pricing-title"
        className="scroll-mt-16 border-t bg-card"
      >
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
          <div>
            <h2
              id="pricing-title"
              className="font-serif text-3xl font-medium tracking-tight text-primary sm:text-4xl"
            >
              One card, from {fromPrice}
            </h2>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
              That is the cheapest card: printed, packed and posted to a UK address. The price you see
              here is the price for that card. Optional extras are added only if you choose them.
            </p>
            <Link href="/create" className={buttonVariants({ size: "lg", className: "mt-8" })}>
              Make a card from {fromPrice}
            </Link>
          </div>
          <div className="rounded-2xl border bg-background p-7 shadow-soft">
            <p className="text-sm font-semibold text-muted-foreground">Included</p>
            <p className="mt-2 font-serif text-4xl font-medium text-primary">{fromPrice}</p>
            <ul className="mt-5 grid gap-2 text-sm leading-relaxed">
              <li>A 7 × 5 inch card on heavy art card</li>
              <li>Your choice of front, message and style</li>
              <li>UK delivery to their door</li>
              <li>A PDF keepsake after payment</li>
            </ul>
            <p className="mt-6 text-sm font-semibold">Optional extras</p>
            <dl className="mt-3 grid gap-2">
              {extras.map((extra) => (
                <div key={extra.name} className="flex justify-between gap-4 text-sm">
                  <dt>{extra.name}</dt>
                  <dd className="font-semibold">{formatPrice(extra.price)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        aria-labelledby="how-it-works-title"
        className="scroll-mt-16 border-t"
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
                className="rounded-2xl border bg-card p-7 shadow-soft"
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
          <p className="mt-8 text-sm text-muted-foreground">
            Need the export steps?{" "}
            <Link href="/export" className="font-semibold text-primary underline-offset-4 hover:underline">
              Read the export guide
            </Link>
            .
          </p>
        </div>
      </section>

      <section aria-labelledby="reviews-title" className="border-t bg-card">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
          <h2 id="reviews-title" className="font-serif text-3xl font-medium tracking-tight text-primary sm:text-4xl">
            Sample reviews
          </h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            These are sample lines, shown until there are real reviews to publish.
          </p>
          <ul className="mt-8 grid gap-5 md:grid-cols-3">
            {sampleReviews.map((review) => (
              <li key={review.quote} className="rounded-2xl border bg-background p-7">
                <p className="leading-relaxed">“{review.quote}”</p>
                <p className="mt-4 text-sm font-semibold text-muted-foreground">{review.name}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
