import { describe, expect, it } from "vitest";

import { CENTRE_CROP, checkPhoto, cropSquare, MAX_PHOTO_BYTES, moveCrop } from "./photo";

const JPEG = [0xff, 0xd8, 0xff, 0xe0];
const file = (bytes: number[], type: string, size = 0) => new Blob([Uint8Array.from(bytes), new Uint8Array(size)], { type });

describe("checkPhoto", () => {
  it("accepts JPG, PNG and WebP", async () => {
    await expect(checkPhoto(file(JPEG, "image/jpeg"))).resolves.toBeUndefined();
    await expect(checkPhoto(file([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "image/png"))).resolves.toBeUndefined();
    const webp = [...new TextEncoder().encode("RIFF0000WEBP")];
    await expect(checkPhoto(file(webp, "image/webp"))).resolves.toBeUndefined();
  });

  it.each([
    ["an SVG", file([60, 115, 118, 103], "image/svg+xml"), "type"],
    ["a file pretending to be a JPG", file([60, 115, 118, 103], "image/jpeg"), "type"],
    ["a photo over 5MB", file(JPEG, "image/jpeg", MAX_PHOTO_BYTES), "size"],
  ])("refuses %s", async (_, photo, problem) => {
    await expect(checkPhoto(photo)).rejects.toMatchObject({ problem });
  });
});

describe("cropping", () => {
  it("starts with the largest square in the middle", () => {
    expect(cropSquare(400, 200, CENTRE_CROP)).toEqual({ left: 100, top: 0, size: 200 });
    expect(cropSquare(400, 200, { ...CENTRE_CROP, zoom: 2 })).toEqual({ left: 150, top: 50, size: 100 });
  });

  it("stops at the edges, and moves straight back from them", () => {
    const edge = moveCrop(400, 200, CENTRE_CROP, 50, 50);
    expect(cropSquare(400, 200, edge)).toEqual({ left: 200, top: 0, size: 200 });
    expect(cropSquare(400, 200, moveCrop(400, 200, edge, -0.5, 0)).left).toBe(100);
  });
});
