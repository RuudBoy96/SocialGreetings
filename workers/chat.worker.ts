import type { WorkerRequest, WorkerResponse } from "@/lib/chat/protocol";
import { ChatSession } from "@/lib/chat/session";
import { ChatError } from "@/lib/parser/errors";

const reply = (response: WorkerResponse) => self.postMessage(response);

let currentId = 0;
const session = new ChatSession((stage) => reply({ id: currentId, type: "progress", stage }));

async function handle(request: WorkerRequest) {
  const { id } = request;
  currentId = id;
  try {
    reply({ id, type: "done", output: await session.run(request) });
  } catch (error) {
    // Other errors can quote the chat, so only a fixed code is sent to the page.
    reply({ id, type: "error", code: error instanceof ChatError ? error.code : "unexpected" });
  }
}

let queue = Promise.resolve();
self.addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  queue = queue.then(() => handle(event.data));
});
