import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { del, get, put } from "@vercel/blob";

import { deleteS3, getS3, putS3, s3Configured } from "./s3";

const MAX_BYTES = 20 * 1024 * 1024;
const memory = new Map<string, { bytes: Uint8Array; type: string }>();

export type ArtworkKind = "print" | "keepsake";

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export function isPdf(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

function signingSecret(): string {
  const secret = process.env.ORDER_SIGNING_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production" && process.env.VERCEL) {
    throw new Error("ORDER_SIGNING_SECRET is required in production.");
  }
  return "dev-order-signing-secret";
}

export function signArtwork(id: string): string {
  return createHmac("sha256", signingSecret()).update(id).digest("hex");
}

export function artworkTokenMatches(id: string, token: string): boolean {
  const expected = Buffer.from(signArtwork(id));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function folder(): string {
  return path.join(process.cwd(), ".data", "artwork");
}

export async function saveArtwork(bytes: Uint8Array, kind: ArtworkKind): Promise<string> {
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) throw new Error("size");
  if (kind === "print" && !isJpeg(bytes)) throw new Error("type");
  if (kind === "keepsake" && !isPdf(bytes)) throw new Error("type");
  const id = randomBytes(16).toString("hex");
  const type = kind === "print" ? "image/jpeg" : "application/pdf";
  memory.set(id, { bytes, type });

  if (s3Configured()) {
    await putS3(`artwork/${id}`, bytes, type);
    return id;
  }

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    await put(`artwork/${id}`, Buffer.from(bytes), {
      access: "private",
      contentType: type,
      token: process.env.BLOB_READ_WRITE_TOKEN,
      addRandomSuffix: false,
    });
    return id;
  }

  await mkdir(folder(), { recursive: true });
  await writeFile(path.join(folder(), id), bytes);
  return id;
}

async function readRemote(id: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  let bytes: Uint8Array | null = null;
  if (s3Configured()) bytes = await getS3(`artwork/${id}`);
  else if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await get(`artwork/${id}`, { access: "private", token: process.env.BLOB_READ_WRITE_TOKEN });
    if (blob?.statusCode === 200 && blob.stream) {
      bytes = new Uint8Array(await new Response(blob.stream).arrayBuffer());
    }
  }
  if (!bytes) return null;
  const type = isPdf(bytes) ? "application/pdf" : "image/jpeg";
  memory.set(id, { bytes, type });
  return { bytes, type };
}

export async function readArtwork(id: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  if (!/^[a-f0-9]{32}$/.test(id)) return null;
  try {
    const bytes = new Uint8Array(await readFile(path.join(folder(), id)));
    const type = isPdf(bytes) ? "application/pdf" : "image/jpeg";
    memory.set(id, { bytes, type });
    return { bytes, type };
  } catch {
    const remote = await readRemote(id);
    if (remote) return remote;
    memory.delete(id);
    return null;
  }
}

export async function deleteArtwork(id: string): Promise<void> {
  if (!/^[a-f0-9]{32}$/.test(id)) return;
  memory.delete(id);
  await unlink(path.join(folder(), id)).catch(() => undefined);
  if (s3Configured()) await deleteS3(`artwork/${id}`);
  else if (process.env.BLOB_READ_WRITE_TOKEN) {
    await del(`artwork/${id}`, { token: process.env.BLOB_READ_WRITE_TOKEN });
  }
}
