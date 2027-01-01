import Link from "next/link";

import { Logo } from "@/components/logo";

const links = [
  { href: "/export", label: "Export guide" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export function SiteFooter() {
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Logo />
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-primary underline-offset-4 hover:underline"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
      <p className="mx-auto max-w-6xl px-5 text-sm text-muted-foreground sm:px-8">
        Greeting cards made from your chats. Printed and posted in the UK.
      </p>
      <p className="mx-auto max-w-6xl px-5 pt-3 pb-10 text-xs leading-relaxed text-muted-foreground sm:px-8">
        Social Greetings is an independent greeting card studio and is not affiliated with, endorsed by, or sponsored
        by WhatsApp, Meta, Telegram, or Apple.
      </p>
    </footer>
  );
}
