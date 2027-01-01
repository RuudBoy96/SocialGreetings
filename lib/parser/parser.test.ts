import { describe, expect, it } from "vitest";

import { parseSources } from ".";
import { localClockTime } from "./clock";
import { ChatError } from "./errors";
import type { ParseHints } from "./types";

function parseOne(path: string, content: string | object, hints?: ParseHints) {
  const text = typeof content === "string" ? content : JSON.stringify(content);
  const [chat] = parseSources([{ path, text }], hints);
  if (!chat) throw new Error("no chat");
  return chat;
}
const rows = (chat: ReturnType<typeof parseOne>) =>
  chat.messages.map((m) => [new Date(m.timestamp).toISOString().slice(0, 19), m.sender, m.text]);
const codeOf = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return error instanceof ChatError ? error.code : error;
  }
};
const latin1 = (text: string) => Buffer.from(text, "utf8").toString("latin1");

describe("WhatsApp", () => {
  it.each([
    ["Android UK", "15/01/2024, 21:30 - Alice: hi", "2024-01-15T21:30:00"],
    ["Android US", "1/15/24, 9:30 PM - Alice: hi", "2024-01-15T21:30:00"],
    ["narrow space before PM", "1/15/24, 9:30\u202fPM - Alice: hi", "2024-01-15T21:30:00"],
    ["lower-case pm", "15/01/2024, 9:30 pm - Alice: hi", "2024-01-15T21:30:00"],
    ["midnight", "1/15/24, 12:05 AM - Alice: hi", "2024-01-15T00:05:00"],
    ["iPhone UK", "[15/01/2024, 21:30:12] Alice: hi", "2024-01-15T21:30:12"],
    ["iPhone US", "[1/15/24, 9:30:12\u202fPM] Alice: hi", "2024-01-15T21:30:12"],
    ["German", "15.01.24, 21:30 - Alice: hi", "2024-01-15T21:30:00"],
    ["year first", "2024-01-15, 21:30 - Alice: hi", "2024-01-15T21:30:00"],
    ["leading mark", "\ufeff\u200e[15/01/2024, 21:30:12] \u200eAlice: hi", "2024-01-15T21:30:12"],
  ])("reads the %s format", (_name, line, time) => {
    expect(rows(parseOne("chat.txt", line))).toEqual([[time, "Alice", "hi"]]);
  });

  it("works out month-first dates from the order of the messages", () => {
    const text = ["1/2/24", "2/3/24", "3/1/24", "4/2/24"].map((d) => `${d}, 9:30 - Al: hi`).join("\n");
    expect(parseOne("chat.txt", text).dateOrder).toEqual({ order: "mdy", certain: true });
  });

  it("says when the date order is a guess, and accepts a correction", () => {
    const text = "03/04/2024, 09:30 - Alice: hi";
    const guess = parseOne("chat.txt", text);
    expect(guess.dateOrder).toEqual({ order: "dmy", certain: false });
    expect(rows(guess)[0]?.[0]).toBe("2024-04-03T09:30:00");
    expect(rows(parseOne("chat.txt", text, { dateOrder: "mdy" }))[0]?.[0]).toBe("2024-03-04T09:30:00");
  });

  it("keeps multi-line messages together", () => {
    const text = "15/01/2024, 09:30 - Alice: one\r\n\r\ntwo: three\r\n99/99/2024, 09:30 - not a date\r\n15/01/2024, 09:31 - Bob: ok\n15/01/2024, 09:32 - Bob: bye";
    expect(rows(parseOne("chat.txt", text)).map((r) => r[2])).toEqual([
      "one\n\ntwo: three\n99/99/2024, 09:30 - not a date",
      "ok",
      "bye",
    ]);
  });

  it("removes notices, media, calls, deleted messages and links", () => {
    const at = "15/01/2024, 09:30 - ";
    const text = [
      "Messages and calls are end-to-end encrypted. No one outside of this chat can read them.",
      'Marta changed the subject from "Sunday Dinners" to "Dinners: season 2"',
      "Alice: <Media omitted>",
      "Alice: This message was deleted",
      "Alice: You deleted this message",
      "Alice: Missed voice call",
      "Alice: null",
      "Alice: IMG-1.jpg (file attached)",
      "Alice: https://example.com/love",
      "Alice: live location shared",
      "Alice: IMG-2.jpg (file attached)\nus at the beach",
      "Alice: look https://example.com/x lovely <This message was edited>",
      "~ Alice: I made a video call plan",
    ].map((line) => at + line).join("\n");
    expect(rows(parseOne("chat.txt", text)).map((r) => [r[1], r[2]])).toEqual([
      ["Alice", "us at the beach"],
      ["Alice", "look lovely"],
      ["Alice", "I made a video call plan"],
    ]);
  });

  it("removes iPhone notices, which are credited to a person", () => {
    const at = "[15/01/2024, 09:30:12] Bob: ";
    const text = [
      "\u200eMessages and calls are end-to-end encrypted.",
      "\u200eimage omitted",
      "\u200eVoice call, 3 min",
      "\u200ePOLL:\nWhere?\n\u200eOPTION: Rome",
      "sunset \u200e<attached: 0001-PHOTO.jpg>",
    ].map((line) => at + line).join("\n");
    expect(rows(parseOne("_chat.txt", text)).map((r) => r[2])).toEqual(["sunset"]);
  });

  it("takes the title from the file name and keeps joined emoji whole", () => {
    const chat = parseOne("WhatsApp Chat with Sam.txt", "15/01/2024, 09:30 - Sam: 👩‍❤️‍👨 ❤️");
    expect(chat.title).toBe("Sam");
    expect(chat.messages[0]?.text).toBe("👩‍❤️‍👨 ❤️");
  });
});

describe("Messenger and Instagram", () => {
  const time = Date.UTC(2024, 0, 15, 12);
  const chat = (messages: object[], names = ["Zoë", "Tom"]) => ({
    participants: names.map((name) => ({ name: latin1(name) })),
    messages: messages.map((m, i) => ({ sender_name: latin1("Zoë"), timestamp_ms: time - i * 1000, ...m })),
    title: "Tom",
  });

  it("repairs accents and emoji, and puts messages in time order", () => {
    const result = parseOne("message_1.json", chat([{ content: latin1("love you ❤️") }, { content: "first" }]));
    expect(result.platform).toBe("messenger");
    expect(result.messages.map((m) => m.text)).toEqual(["first", "love you ❤️"]);
    expect(result.messages[1]).toMatchObject({ sender: "Zoë", timestamp: localClockTime(time) });
  });

  it("leaves correct text alone", () => {
    const result = parseOne("message_1.json", chat([{ content: "café ❤️" }, { content: "café" }]));
    expect(result.messages.map((m) => m.text)).toEqual(["café", "café ❤️"]);
  });

  it("drops reactions, calls, attachments and unsent messages", () => {
    const result = parseOne("message_1.json", chat([
      { content: latin1("Reacted ❤️ to your message ") },
      { content: "Zoe sent an attachment." },
      { content: "Tom missed your call." },
      { content: "Liked a message" },
      { content: "gone", is_unsent: true },
      { content: "The video chat ended.", call_duration: 40 },
      { photos: [{}] },
      { content: "hello" },
    ]));
    expect(result.messages.map((m) => m.text)).toEqual(["hello"]);
  });

  it("detects Instagram from the folder, and accepts a hint", () => {
    const json = chat([{ content: "hi" }]);
    expect(parseOne("a.zip/your_instagram_activity/messages/inbox/tom_1/message_1.json", json).platform).toBe("instagram");
    expect(parseOne("message_1.json", json, { platform: "instagram" }).platform).toBe("instagram");
  });

  it("joins split files with the encrypted chat download", () => {
    const encrypted = {
      participants: ["Zoë", "Tom"],
      threadName: "Tom_4",
      messages: [
        { senderName: "Tom", text: "secret ❤️", timestamp: time + 5000, type: "text", isUnsent: false },
        { senderName: "Tom", text: "x", timestamp: time, type: "placeholder", isUnsent: false },
      ],
    };
    const chats = parseSources([
      { path: "inbox/tom/message_1.json", text: JSON.stringify(chat([{ content: "new" }])) },
      { path: "inbox/tom/message_2.json", text: JSON.stringify(chat([{ content: "old", timestamp_ms: 1e12 }])) },
      { path: "Tom_4.json", text: JSON.stringify(encrypted) },
    ]);
    expect(chats).toHaveLength(1);
    expect(chats[0]?.messages.map((m) => m.text)).toEqual(["old", "new", "secret ❤️"]);
  });

  it("keeps different chats apart, longest first", () => {
    const chats = parseSources([
      { path: "inbox/a/message_1.json", text: JSON.stringify(chat([{ content: "a" }], ["Zoë", "Ann"])) },
      { path: "inbox/b/message_1.json", text: JSON.stringify(chat([{ content: "b" }, { content: "c" }])) },
    ]);
    expect(chats.map((c) => c.messages.length)).toEqual([2, 1]);
  });
});

describe("Telegram", () => {
  const message = { id: 1, type: "message", date: "2024-01-15T21:30:12", from: "Alice" };
  const chat = {
    name: "Alice", type: "personal_chat", id: 9,
    messages: [
      { ...message, type: "service", action: "phone_call", text: "" },
      { ...message, text: ["I ", { type: "bold", text: "love" }, " you ", { type: "link", text: "https://a.b" }] },
      { ...message, text: "copied", forwarded_from: "News" },
      { ...message, from: null, text: "deleted account" },
    ],
  };

  it("joins formatted text and skips calls and forwards", () => {
    const result = parseOne("result.json", chat);
    expect(result.title).toBe("Alice");
    expect(rows(result)).toEqual([["2024-01-15T21:30:12", "Alice", "I love you"]]);
  });

  it("finds each chat in a full account export", () => {
    expect(parseSources([{ path: "result.json", text: JSON.stringify({ chats: { list: [chat, { ...chat, id: 10 }] } }) }])).toHaveLength(2);
  });
});

describe("iMessage", () => {
  it("reads imessage-exporter files", () => {
    const text = `May 17, 2022  5:29:42 PM (Read by them after 1 hour, 49 seconds)
Me
Hello
there: you

May 17, 2022  5:30:42 PM
Sam
love you x
Sent with Confetti
Tapbacks:
    Loved by Me

    May 17, 2022  5:31:42 PM
    Me
    a reply shown again later

May 17, 2022  5:32:00 PM You named the conversation Us

May 17, 2022  5:33:42 PM
Me
/Users/me/Library/Messages/Attachments/a/IMG_1.jpeg
`;
    expect(rows(parseOne("Sam.txt", text))).toEqual([
      ["2022-05-17T17:29:42", "Me", "Hello\nthere: you"],
      ["2022-05-17T17:30:42", "Sam", "love you x"],
    ]);
  });

  it("reads one-line formats", () => {
    const text = "Jan 15, 2024, 9:30:12 AM - Alice: hi\nJan 15, 2024 at 9:31:12 PM - Bob: hey\nmore";
    expect(rows(parseOne("a.txt", text))).toEqual([
      ["2024-01-15T09:30:12", "Alice", "hi"],
      ["2024-01-15T21:31:12", "Bob", "hey\nmore"],
    ]);
  });

  it("reads the one-line text file TextPort publishes", () => {
    const text = `[2026-03-03 18:02] Jordan (+1 555-010-0142): Can you take her Saturday?
[2026-03-03 18:15] Sam: I work until 2. I can get her at 3
[2026-03-03 18:16] Jordan (+1 555-010-0142): Fine. Don't be late again
[2026-03-03 18:16] Jordan (+1 555-010-0142): [Attached: IMG_4471.jpeg]
`;
    const chat = parseOne("Messages_Sam_export.txt", text);
    expect(chat.platform).toBe("imessage");
    expect(rows(chat)).toEqual([
      ["2026-03-03T18:02:00", "Jordan", "Can you take her Saturday?"],
      ["2026-03-03T18:15:00", "Sam", "I work until 2. I can get her at 3"],
      ["2026-03-03T18:16:00", "Jordan", "Fine. Don't be late again"],
    ]);
  });

  it("uses the hint for the layout it shares with WhatsApp", () => {
    const line = "[1/15/24, 9:30:12 AM] Alice: hi";
    expect(parseOne("a.txt", line, { platform: "imessage" }).platform).toBe("imessage");
    expect(parseOne("a.txt", line).platform).toBe("whatsapp");
  });
});

describe("files that are not chats", () => {
  it("gives a fixed error that never quotes the file", () => {
    expect(codeOf(() => parseSources([{ path: "a.txt", text: "shopping list" }]))).toBe("unknown-format");
    expect(codeOf(() => parseSources([{ path: "a.json", text: '{"private": oops' }]))).toBe("unknown-format");
    expect(codeOf(() => parseSources([{ path: "a.json", text: '{"a":1}' }]))).toBe("unknown-format");
    expect(codeOf(() => parseSources([{ path: "a.txt", text: "15/01/2024, 09:30 - Al: <Media omitted>" }]))).toBe("no-messages");
  });
});
