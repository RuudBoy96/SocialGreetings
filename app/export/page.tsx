import type { Metadata } from "next";
import Link from "next/link";

import { PageIntro } from "@/components/page-intro";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Export guide",
  description: "How to save a chat export for a Social Greetings card. The file is read on your device.",
};

const guides = [
  {
    name: "WhatsApp",
    steps: [
      "Open the chat you want to turn into a card.",
      "On iPhone, tap the name at the top, then Export Chat. On Android, open the chat menu and choose More, then Export chat.",
      "Choose Without media. The card only needs the text.",
      "Save the .txt file, or the .zip if your phone makes one, and open it on the card page.",
    ],
  },
  {
    name: "Messenger",
    steps: [
      "On Facebook, open Settings, then Accounts Centre, then Your information and permissions.",
      "Choose Download your information, and select Messages.",
      "Set the format to JSON, not HTML. Choose the conversation and a date range.",
      "When the download is ready, open the .zip, or the message .json files, on the card page.",
    ],
  },
  {
    name: "Instagram",
    steps: [
      "Open Accounts Centre, then Your information and permissions, then Download your information.",
      "Select Messages and set the format to JSON.",
      "When the download is ready, open the .zip on the card page.",
    ],
  },
  {
    name: "Telegram",
    steps: [
      "Use Telegram Desktop on a computer. The phone app does not make the file this card reader needs.",
      "Open the chat, then the menu, then Export chat history.",
      "Choose JSON as the format, and leave photos and videos out.",
      "Open the result.json file, or the folder Telegram saved, on the card page.",
    ],
  },
  {
    name: "iMessage",
    steps: [
      "iMessage has no export of its own.",
      "On an iPhone, TextPort can import the chat from Messages and save it as a text file. Set your name first, so your own messages are not labelled outgoing. Choose Text, not PDF or a spreadsheet. Importing from Messages keeps the chat on the phone. The iPhone app needs iOS 26.4 or later, and a subscription to export.",
      "On a Mac or PC, imessage-exporter saves the conversation as a plain .txt file.",
      "Open that .txt file on the card page.",
    ],
  },
];

export default function ExportGuidePage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <PageIntro title="Export guide">
        Save the chat as a file, then open it on the card page. The file is read on your device. It is not uploaded.
      </PageIntro>
      <div className="mt-12 grid gap-8">
        {guides.map((guide) => (
          <section key={guide.name} className="rounded-2xl border bg-card p-6">
            <h2 className="font-serif text-2xl font-medium text-primary">{guide.name}</h2>
            <ol className="mt-4 grid list-decimal gap-2 pl-5 leading-relaxed text-muted-foreground">
              {guide.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      <Link href="/create" className={buttonVariants({ className: "mt-10" })}>
        Make a card
      </Link>
    </div>
  );
}
