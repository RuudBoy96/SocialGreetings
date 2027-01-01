import { describe, expect, it } from "vitest";

import { artworkTokenMatches, isJpeg, isPdf, saveArtwork, signArtwork } from "./artwork";

describe("artwork", () => {
  it("accepts a JPEG print file and a PDF keepsake", async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0x00]);
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
    expect(isJpeg(jpeg)).toBe(true);
    expect(isPdf(pdf)).toBe(true);
    const id = await saveArtwork(jpeg, "print");
    expect(artworkTokenMatches(id, signArtwork(id))).toBe(true);
    await expect(saveArtwork(pdf, "print")).rejects.toThrow("type");
  });
});
