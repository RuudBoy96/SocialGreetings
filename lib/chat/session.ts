import { parseSources } from "@/lib/parser";
import { ChatError } from "@/lib/parser/errors";
import { readChatFiles } from "@/lib/parser/read-files";
import type { ParsedChat, ParseHints } from "@/lib/parser/types";
import { sampleFile } from "@/lib/samples";
import { analyse } from "@/lib/stats";
import type { ChatStats } from "@/lib/stats/types";

import type { ChatSummary, OpenStage, WorkerRequest } from "./protocol";

const isoDate = (time: number) => new Date(time).toISOString().slice(0, 10);

function summarise({ id, title, platform, messages, dateOrder }: ParsedChat): ChatSummary {
  const counts = new Map<string, number>();
  for (const { sender } of messages) counts.set(sender, (counts.get(sender) ?? 0) + 1);
  const senders = [...counts]
    .map(([name, count]) => ({ name, messages: count }))
    .sort((a, b) => b.messages - a.messages);
  return {
    id,
    title,
    platform,
    messageCount: messages.length,
    firstDate: isoDate(messages[0]?.timestamp ?? 0),
    lastDate: isoDate(messages.at(-1)?.timestamp ?? 0),
    senders,
    needsPeople: senders.length > 2,
    suggestedPeople: senders.slice(0, 2).map(({ name }) => ({ name, aliases: [name] })),
    dateOrder,
  };
}

/** Holds the open chat. It runs inside the worker, so messages never reach the page. */
export class ChatSession {
  private files: File[] = [];
  private chats: ParsedChat[] = [];

  constructor(private readonly onStage: (stage: OpenStage) => void = () => undefined) {}

  async run(request: WorkerRequest): Promise<ChatSummary[] | ChatStats> {
    switch (request.action) {
      case "open":
        return this.open(request.input.files, request.input.hints);
      case "openSample":
        return this.open([sampleFile(request.input.platform)]);
      case "reopen":
        if (this.files.length === 0) throw new ChatError("not-open");
        return this.open(this.files, request.input.hints);
      case "analyse":
        return this.analyse(request.input);
    }
  }

  private async open(files: File[], hints?: ParseHints): Promise<ChatSummary[]> {
    this.chats = [];
    this.files = files;
    this.onStage("reading");
    const sources = await readChatFiles(files);
    this.onStage("sorting");
    this.chats = parseSources(sources, hints);
    return this.chats.map(summarise);
  }

  private analyse({ chatId, options }: Extract<WorkerRequest, { action: "analyse" }>["input"]) {
    const chat = this.chats.find(({ id }) => id === chatId);
    if (!chat) throw new ChatError(this.chats.length > 0 ? "chat-not-found" : "not-open");
    const stats = analyse(chat.messages, options);
    if (!stats) throw new ChatError("no-messages");
    return stats;
  }
}
