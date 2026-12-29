import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Logo />
        <p className="text-sm text-muted-foreground">
          Greeting cards made from your chats. Printed and posted in the UK.
        </p>
      </div>
      <p className="mx-auto max-w-6xl px-5 pb-10 text-xs leading-relaxed text-muted-foreground sm:px-8">
        Social Greetings is an independent greeting card studio and is not affiliated with, endorsed by, or sponsored
        by WhatsApp, Meta, Telegram, or Apple.
      </p>
    </footer>
  );
}
