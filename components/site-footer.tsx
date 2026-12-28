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
    </footer>
  );
}
