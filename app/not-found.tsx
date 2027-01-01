import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <section className="mx-auto max-w-2xl px-5 py-28 text-center sm:px-8">
      <h1 className="font-serif text-4xl font-medium tracking-tight text-primary sm:text-5xl">
        We could not find that page
      </h1>
      <p className="mt-5 text-lg text-muted-foreground">
        The link may be old, or the address may have a typo.
      </p>
      <Link href="/" className={buttonVariants({ className: "mt-9" })}>
        Back to the home page
      </Link>
    </section>
  );
}
