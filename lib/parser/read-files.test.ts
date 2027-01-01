import { strToU8, zipSync, type Zippable } from "fflate";
import { describe, expect, it } from "vitest";

import { MAX_TEXT_BYTES, readChatFiles } from "./read-files";

const CHAT = "15/01/2024, 09:30 - Alice: hi ❤️";

const bytes = (data: Uint8Array) => new Uint8Array(data);
const zip = (files: Zippable, name = "WhatsApp Chat - Sam.zip") =>
  new File([bytes(zipSync(files))], name);
const read = (...files: File[]) => readChatFiles(files);

/** Overwrites part of the first central directory record. */
function patchDirectory(data: Uint8Array, offset: number, values: number[]): File {
  const copy = bytes(data);
  const at = Buffer.from(copy).indexOf(Buffer.from([0x50, 0x4b, 1, 2]));
  copy.set(values, at + offset);
  return new File([copy], "a.zip");
}

describe("readChatFiles", () => {
  it("reads .txt files as UTF-8 or UTF-16", async () => {
    const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(CHAT, "utf16le")]);
    expect((await read(new File([CHAT], "a.txt")))[0]?.text).toBe(CHAT);
    expect((await read(new File([utf16], "a.txt")))[0]?.text).toBe(CHAT);
  });

  it("reads the chat from a zip and ignores photos", async () => {
    const file = zip({ "_chat.txt": strToU8(CHAT), "photo.jpg": new Uint8Array(100), "notes.txt": strToU8("no") });
    expect(await read(file)).toEqual([{ path: "WhatsApp Chat - Sam.zip", text: CHAT }]);
  });

  it("reads files that were stored without compression", async () => {
    expect((await read(zip({ "_chat.txt": [strToU8(CHAT), { level: 0 }] })))[0]?.text).toBe(CHAT);
  });

  it("picks conversations out of a Facebook download", async () => {
    const file = zip({
      "messages/inbox/sam_1/message_1.json": strToU8("{}"),
      "messages/inbox/sam_1/message_2.json": strToU8("{}"),
      "profile/details.json": strToU8("{}"),
      "__MACOSX/._message_1.json": strToU8("{}"),
    }, "facebook.zip");
    expect((await read(file)).map((f) => f.path)).toEqual([
      "facebook.zip/messages/inbox/sam_1/message_1.json",
      "facebook.zip/messages/inbox/sam_1/message_2.json",
    ]);
  });

  it.each([
    ["a nested zip", { "_chat.txt": strToU8(CHAT), "more.zip": strToU8("PK") }],
    ["a program", { "_chat.txt": strToU8(CHAT), "setup.EXE": strToU8("MZ") }],
    ["a symbolic link", { "_chat.txt": [strToU8("/etc/passwd"), { os: 3, attrs: (0o120777 << 16) >>> 0 }] }],
  ] as [string, Zippable][])("refuses a zip with %s", async (_name, files) => {
    await expect(read(zip(files))).rejects.toMatchObject({ code: "unsafe-zip" });
  });

  it("refuses a zip bomb from its stated size", async () => {
    const file = zip({ "_chat.txt": new Uint8Array(MAX_TEXT_BYTES + 1).fill(97) });
    expect(file.size).toBeLessThan(200_000);
    await expect(read(file)).rejects.toMatchObject({ code: "text-too-large" });
  });

  it("stops a zip bomb that lies about its size", async () => {
    const data = zipSync({ "_chat.txt": new Uint8Array(MAX_TEXT_BYTES + 1).fill(97) });
    await expect(read(patchDirectory(data, 24, [10, 0, 0, 0]))).rejects.toMatchObject({ code: "text-too-large" });
  });

  it("counts text across all files towards the limit", async () => {
    const half = new Uint8Array(MAX_TEXT_BYTES / 2 + 1).fill(97);
    await expect(read(new File([half], "a.txt"), new File([half], "b.txt"))).rejects.toMatchObject({ code: "text-too-large" });
  });

  it("refuses locked, damaged and empty zips", async () => {
    const data = zipSync({ "_chat.txt": strToU8(CHAT) });
    await expect(read(patchDirectory(data, 8, [1, 0]))).rejects.toMatchObject({ code: "locked-zip" });
    await expect(read(new File([bytes(data.slice(0, 40))], "a.zip"))).rejects.toMatchObject({ code: "bad-zip" });
    await expect(read(zip({ "a.jpg": strToU8("x") }))).rejects.toMatchObject({ code: "no-chat-in-zip" });
    await expect(read(zip({ "messages.html": strToU8("x") }))).rejects.toMatchObject({ code: "html-export" });
  });

  it("checks what is in the file, not only its name", async () => {
    const program = new Uint8Array([0x4d, 0x5a, 0x90, 0, 3, 0]);
    const zipped = bytes(zipSync({ "a.txt": strToU8(CHAT) }));
    for (const file of [new File([program], "a.txt"), new File([zipped], "a.txt"), new File([CHAT], "a.pdf")]) {
      await expect(read(file)).rejects.toMatchObject({ code: "unsupported-file" });
    }
    await expect(read(zip({ "_chat.txt": program }))).rejects.toMatchObject({ code: "unsupported-file" });
  });
});
