import { ChatError } from "./errors";
import type { SourceFile } from "./types";
import { extractEntry, readZipDirectory, type ZipEntry } from "./zip";

export const MAX_TEXT_BYTES = 50 * 1024 * 1024;
/** Zips can be larger because photos inside them are skipped, not read. */
export const MAX_ZIP_BYTES = 500 * 1024 * 1024;
export const MAX_FILES = 20;

function decode(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  // Text never contains a zero byte, so this catches programs and images.
  if (bytes.subarray(0, 8192).includes(0)) throw new ChatError("unsupported-file");
  return new TextDecoder("utf-8").decode(bytes);
}

/** Picks the files that can hold a chat and leaves everything else unopened. */
function chatEntries(entries: ZipEntry[]): ZipEntry[] {
  const files = entries.filter(({ path }) => !path.endsWith("/") && !/(?:^|\/)(?:__MACOSX\/|\._)/.test(path));
  const text = files.filter(({ path }) => /\.txt$/i.test(path));
  const whatsapp = text.filter(({ path }) => /(?:^|\/)(?:_chat|whatsapp[^/]*)\.txt$/i.test(path));
  if (whatsapp.length > 0) return whatsapp;

  const json = files.filter(({ path }) => /\.json$/i.test(path));
  const known = json.filter(({ path }) => /(?:^|\/)(?:message_\d+|result)\.json$/i.test(path));
  // The encrypted Messenger download is a flat list of files named after people.
  const chosen = known.length > 0 ? known : json.length > 0 ? json : text;
  if (chosen.length > 0) return chosen;
  throw new ChatError(files.some(({ path }) => /\.html?$/i.test(path)) ? "html-export" : "no-chat-in-zip");
}

async function isZip(file: File): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return bytes[0] === 0x50 && bytes[1] === 0x4b;
}

/** Reads the chosen files on this device, within the size limits. */
export async function readChatFiles(files: File[]): Promise<SourceFile[]> {
  if (files.length === 0) throw new ChatError("empty-selection");
  if (files.length > MAX_FILES) throw new ChatError("too-many-files");

  const sources: SourceFile[] = [];
  let remaining = MAX_TEXT_BYTES;
  const add = (path: string, bytes: Uint8Array) => {
    remaining -= bytes.byteLength;
    sources.push({ path, text: decode(bytes) });
  };

  for (const file of files) {
    if (await isZip(file)) {
      if (!/\.zip$/i.test(file.name)) throw new ChatError("unsupported-file");
      if (file.size > MAX_ZIP_BYTES) throw new ChatError("file-too-large");
      const entries = chatEntries(await readZipDirectory(file));
      if (entries.reduce((sum, entry) => sum + entry.size, 0) > remaining) {
        throw new ChatError("text-too-large");
      }
      for (const entry of entries) {
        const isNamelessChat = /(?:^|\/)_chat\.txt$/i.test(entry.path);
        const path = isNamelessChat ? file.name : `${file.name}/${entry.path}`;
        add(path, await extractEntry(file, entry, remaining));
      }
      continue;
    }
    if (/\.html?$/i.test(file.name)) throw new ChatError("html-export");
    if (/\.zip$/i.test(file.name)) throw new ChatError("bad-zip");
    if (!/\.(?:txt|json)$/i.test(file.name)) throw new ChatError("unsupported-file");
    if (file.size > remaining) throw new ChatError("text-too-large");
    add(file.name, new Uint8Array(await file.arrayBuffer()));
  }
  return sources;
}
