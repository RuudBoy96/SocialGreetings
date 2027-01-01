import Link from "next/link";

import { Logo } from "@/components/logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1">
          <Link
            href="/#pricing"
            className="hidden h-11 items-center rounded-full px-3 text-sm font-semibold whitespace-nowrap text-foreground outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 sm:inline-flex"
          >
            Pricing
          </Link>
          <Link
            href="/#how-it-works"
            className="hidden h-11 items-center rounded-full px-3 text-sm font-semibold whitespace-nowrap text-foreground outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 md:inline-flex"
          >
            How it works
          </Link>
          <Link
            href="/create"
            className="inline-flex h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold whitespace-nowrap text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Make a card
          </Link>
        </nav>
      </div>
    </header>
  );
}
