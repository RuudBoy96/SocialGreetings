import type { ChatErrorCode } from "@/lib/parser/errors";
import type { DateOrderGuess, ParseHints, Platform } from "@/lib/parser/types";
import type { SamplePlatform } from "@/lib/samples";
import type { AnalysisOptions, ChatStats, Person } from "@/lib/stats/types";

/** What the page is told about a chat. It never includes the messages. */
export interface ChatSummary {
  id: string;
  title: string;
  platform: Platform;
  messageCount: number;
  firstDate: string;
  lastDate: string;
  /** Most messages first. */
  senders: { name: string; messages: number }[];
  /** True for group chats, or when someone's name changed part way through. */
  needsPeople: boolean;
  suggestedPeople: Person[];
  /** WhatsApp only. If `certain` is false, ask whether dates are day-first. */
  dateOrder?: DateOrderGuess;
}

export type OpenStage = "reading" | "sorting";

export interface ChatActions {
  open: { input: { files: File[]; hints?: ParseHints }; output: ChatSummary[] };
  openSample: { input: { platform: SamplePlatform }; output: ChatSummary[] };
  /** Reads the same files again, for example with the other date order. */
  reopen: { input: { hints: ParseHints }; output: ChatSummary[] };
  analyse: { input: { chatId: string; options: AnalysisOptions }; output: ChatStats };
}

export type ChatAction = keyof ChatActions;

export type WorkerRequest = {
  [A in ChatAction]: { id: number; action: A; input: ChatActions[A]["input"] };
}[ChatAction];

export type WorkerResponse =
  | { id: number; type: "progress"; stage: OpenStage }
  | { id: number; type: "done"; output: ChatActions[ChatAction]["output"] }
  | { id: number; type: "error"; code: ChatErrorCode };
