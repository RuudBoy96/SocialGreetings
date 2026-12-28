import { ChatError } from "@/lib/parser/errors";

import type { ChatAction, ChatActions, OpenStage, WorkerResponse } from "./protocol";

interface Pending {
  resolve: (output: never) => void;
  reject: (error: ChatError) => void;
}

/**
 * Talks to the chat worker. Call `dispose()` when the person leaves the studio or
 * removes their chat: it stops the worker and frees everything it had read.
 */
export function createChatClient(onStage?: (stage: OpenStage) => void) {
  const worker = new Worker(new URL("../../workers/chat.worker.ts", import.meta.url), {
    type: "module",
  });
  const pending = new Map<number, Pending>();
  let nextId = 1;
  let closed = false;

  const close = (code: "unexpected" | "not-open") => {
    closed = true;
    worker.terminate();
    for (const { reject } of pending.values()) reject(new ChatError(code));
    pending.clear();
  };

  worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
    if (data.type === "progress") {
      onStage?.(data.stage);
      return;
    }
    const request = pending.get(data.id);
    pending.delete(data.id);
    if (data.type === "done") request?.resolve(data.output as never);
    else request?.reject(new ChatError(data.code));
  };
  worker.onerror = (event) => {
    event.preventDefault();
    close("unexpected");
  };

  function send<A extends ChatAction>(
    action: A,
    input: ChatActions[A]["input"],
  ): Promise<ChatActions[A]["output"]> {
    if (closed) return Promise.reject(new ChatError("not-open"));
    return new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      worker.postMessage({ id, action, input });
    });
  }

  return { send, dispose: () => close("not-open") };
}

export type ChatClient = ReturnType<typeof createChatClient>;
