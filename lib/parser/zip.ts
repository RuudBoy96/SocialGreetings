import { ChatError } from "./errors";

const MAX_ENTRIES = 20_000;
const MAX_DIRECTORY_BYTES = 16 * 1024 * 1024;
const END_RECORD_BYTES = 22;
const MAX_COMMENT_BYTES = 0xffff;

const BLOCKED_FILES =
  /\.(?:zip|7z|rar|gz|tgz|bz2|xz|tar|cab|iso|dmg|jar|apk|aab|ipa|exe|dll|com|scr|msi|bat|cmd|ps1|vbs|sh|app|pkg|deb|rpm|so|dylib|elf|bin)$/i;

export interface ZipEntry {
  path: string;
  size: number;
  compressedSize: number;
  method: number;
  offset: number;
  encrypted: boolean;
}

async function readView(file: Blob, start: number, end: number): Promise<DataView> {
  const buffer = await file.slice(start, end).arrayBuffer();
  if (buffer.byteLength !== end - start) throw new ChatError("bad-zip");
  return new DataView(buffer);
}

function textAt(view: DataView, offset: number, length: number): string {
  return new TextDecoder().decode(new Uint8Array(view.buffer, offset, length));
}

/**
 * Reads the list of files without unpacking anything, and refuses the whole zip if
 * it holds nested archives, programs or symbolic links.
 */
export async function readZipDirectory(file: Blob): Promise<ZipEntry[]> {
  if (file.size < END_RECORD_BYTES) throw new ChatError("bad-zip");
  const tailStart = Math.max(0, file.size - END_RECORD_BYTES - MAX_COMMENT_BYTES);
  const tail = await readView(file, tailStart, file.size);
  let end = tail.byteLength - END_RECORD_BYTES;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new ChatError("bad-zip");

  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true);
  const start = tail.getUint32(end + 16, true);
  if (start + size > file.size) throw new ChatError("bad-zip");
  if (count > MAX_ENTRIES || size > MAX_DIRECTORY_BYTES) throw new ChatError("unsafe-zip");

  const directory = await readView(file, start, start + size);
  const entries: ZipEntry[] = [];
  let at = 0;
  for (let i = 0; i < count; i++) {
    if (at + 46 > size || directory.getUint32(at, true) !== 0x02014b50) {
      throw new ChatError("bad-zip");
    }
    const nameLength = directory.getUint16(at + 28, true);
    const next =
      at + 46 + nameLength + directory.getUint16(at + 30, true) + directory.getUint16(at + 32, true);
    if (next > size) throw new ChatError("bad-zip");
    const path = textAt(directory, at + 46, nameLength);
    const unixMode = directory.getUint32(at + 38, true) >>> 16;
    const isSymlink = (unixMode & 0xf000) === 0xa000;
    if (isSymlink || BLOCKED_FILES.test(path)) throw new ChatError("unsafe-zip");
    entries.push({
      path,
      size: directory.getUint32(at + 24, true),
      compressedSize: directory.getUint32(at + 20, true),
      method: directory.getUint16(at + 10, true),
      offset: directory.getUint32(at + 42, true),
      encrypted: (directory.getUint16(at + 8, true) & 1) === 1,
    });
    at = next;
  }
  return entries;
}

/**
 * Unpacks one file, stopping as soon as it passes the limit. The size written in the
 * zip is not trusted, because a zip bomb can lie about it.
 */
export async function extractEntry(file: Blob, entry: ZipEntry, limit: number): Promise<Uint8Array> {
  if (entry.encrypted) throw new ChatError("locked-zip");
  if (entry.method !== 0 && entry.method !== 8) throw new ChatError("bad-zip");
  if (entry.size > limit) throw new ChatError("text-too-large");

  const header = await readView(file, entry.offset, entry.offset + 30);
  if (header.getUint32(0, true) !== 0x04034b50) throw new ChatError("bad-zip");
  const start = entry.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  const end = start + entry.compressedSize;
  if (end > file.size) throw new ChatError("bad-zip");

  const packed = file.slice(start, end).stream();
  const stream =
    entry.method === 0 ? packed : packed.pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) throw new ChatError("text-too-large");
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error instanceof ChatError ? error : new ChatError("bad-zip");
  }
  if (total !== entry.size) throw new ChatError("bad-zip");

  const output = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    output.set(chunk, at);
    at += chunk.byteLength;
  }
  return output;
}
