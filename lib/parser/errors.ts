export const CHAT_ERRORS = {
  "empty-selection": "Choose a chat export to open.",
  "too-many-files": "Choose no more than 20 files at a time.",
  "unsupported-file":
    "We can only open .txt, .json and .zip chat exports. Check the export steps and try again.",
  "html-export":
    "This export is in HTML format. Export the chat again and choose JSON.",
  "file-too-large": "This file is over the size limit. Export the chat without media.",
  "text-too-large":
    "This chat has more than 50MB of text, which is more than we can open.",
  "bad-zip": "We could not read this zip file. Export the chat again.",
  "unsafe-zip":
    "This zip contains files we do not open, such as apps or other zips. Export the chat without media.",
  "locked-zip": "This zip is password protected. Export the chat again without one.",
  "no-chat-in-zip": "We could not find a chat in this zip file.",
  "unknown-format": "We could not recognise this as a chat export.",
  "no-messages": "We could not find any messages in this chat.",
  "chat-not-found": "We could not find that chat in the export.",
  "not-open": "Open a chat first.",
  unexpected: "Something went wrong while reading this chat. Try exporting it again.",
} as const;

export type ChatErrorCode = keyof typeof CHAT_ERRORS;

/** Carries a fixed message only, so chat text can never leak through an error. */
export class ChatError extends Error {
  constructor(readonly code: ChatErrorCode) {
    super(CHAT_ERRORS[code]);
    this.name = "ChatError";
  }
}
