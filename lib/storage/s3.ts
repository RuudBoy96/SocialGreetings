import { createHash, createHmac } from "node:crypto";

const hash = (value: string | Uint8Array) => createHash("sha256").update(value).digest("hex");
const hmac = (key: Buffer | string, value: string) => createHmac("sha256", key).update(value).digest();

function config() {
  const bucket = process.env.S3_BUCKET;
  const region = process.env.S3_REGION;
  const accessKey = process.env.S3_ACCESS_KEY_ID;
  const secretKey = process.env.S3_SECRET_ACCESS_KEY;
  if (!bucket || !region || !accessKey || !secretKey) return null;
  const endpoint = process.env.S3_ENDPOINT?.replace(/\/$/, "");
  const pathStyle = process.env.S3_FORCE_PATH_STYLE === "true" || Boolean(endpoint);
  const host = endpoint ? new URL(endpoint).host : pathStyle ? `s3.${region}.amazonaws.com` : `${bucket}.s3.${region}.amazonaws.com`;
  const origin = endpoint ?? `https://${host}`;
  return { bucket, region, accessKey, secretKey, host, origin, pathStyle };
}

export function s3Configured(): boolean {
  return config() !== null;
}

function objectUrl(key: string) {
  const current = config();
  if (!current) return null;
  const path = current.pathStyle ? `/${current.bucket}/${key}` : `/${key}`;
  return { ...current, url: `${current.origin}${path}`, path };
}

function signedHeaders(method: "GET" | "PUT" | "DELETE", key: string, body: Uint8Array, contentType?: string) {
  const target = objectUrl(key);
  if (!target) return null;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const payloadHash = hash(body);
  const headers: Record<string, string> = {
    host: target.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) headers["content-type"] = contentType;
  const signed = Object.keys(headers).sort();
  const canonicalHeaders = signed.map((name) => `${name}:${headers[name]}\n`).join("");
  const canonical = [method, target.path, "", canonicalHeaders, signed.join(";"), payloadHash].join("\n");
  const scope = `${date}/${target.region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, hash(canonical)].join("\n");
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${target.secretKey}`, date), target.region), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${target.accessKey}/${scope}, SignedHeaders=${signed.join(";")}, Signature=${signature}`;
  return { url: target.url, headers };
}

export async function putS3(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
  const signed = signedHeaders("PUT", key, bytes, contentType);
  if (!signed) throw new Error("S3 is not configured.");
  const response = await fetch(signed.url, { method: "PUT", headers: signed.headers, body: Buffer.from(bytes) });
  if (!response.ok) throw new Error("S3 upload failed.");
}

export async function getS3(key: string): Promise<Uint8Array | null> {
  const signed = signedHeaders("GET", key, new Uint8Array());
  if (!signed) return null;
  const response = await fetch(signed.url, { method: "GET", headers: signed.headers });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("S3 download failed.");
  return new Uint8Array(await response.arrayBuffer());
}

export async function deleteS3(key: string): Promise<void> {
  const signed = signedHeaders("DELETE", key, new Uint8Array());
  if (!signed) return;
  const response = await fetch(signed.url, { method: "DELETE", headers: signed.headers });
  if (!response.ok && response.status !== 404) throw new Error("S3 delete failed.");
}
