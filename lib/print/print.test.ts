import { deflateSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { A5_FOLDED, asPages, type Box, DPI, PRODIGI_7X5, sheetTrim } from "./formats";
import { setJpegDpi, setPngDpi } from "./metadata";
import { createPdf } from "./pdf";
import { toValidXml } from "./svg";

const area = ({ width, height }: Box) => width * height;

describe("card formats", () => {
  it("matches the size and layout Prodigi asks for", () => {
    const [sheet] = PRODIGI_7X5.sheets;
    expect(PRODIGI_7X5.sheets).toHaveLength(1);
    expect(sheet).toMatchObject({ width: 6118, height: 2161 });
    expect(sheet?.panels.map(({ side }) => side)).toEqual(["back", "front", "inside-left", "inside-right"]);
  });

  it("gives A5 two sheets with 3mm bleed", () => {
    expect(A5_FOLDED.sheets.map(({ width, height }) => [width, height])).toEqual([[3566, 2550], [3566, 2550]]);
    expect(sheetTrim(A5_FOLDED.sheets[0]!)).toEqual({ x: 35, y: 35, width: 3496, height: 2480 });
  });

  it.each([PRODIGI_7X5, A5_FOLDED, asPages(PRODIGI_7X5)])("covers every pixel of $id once", ({ sheets, widthMm, heightMm }) => {
    for (const sheet of sheets) {
      expect(sheet.panels.reduce((sum, { bleed }) => sum + area(bleed), 0)).toBe(area({ x: 0, y: 0, ...sheet }));
      let edge = 0;
      for (const { bleed, trim } of sheet.panels) {
        expect(bleed.x).toBe(edge);
        edge += bleed.width;
        expect(trim.x).toBeGreaterThanOrEqual(bleed.x);
        expect(trim.x + trim.width).toBeLessThanOrEqual(bleed.x + bleed.width);
        // Prodigi's own template is a little smaller than the advertised card size.
        expect(Math.abs((trim.width / DPI) * 25.4 - widthMm)).toBeLessThan(0.7);
        expect(Math.abs((trim.height / DPI) * 25.4 - heightMm)).toBeLessThan(0.7);
      }
    }
  });
});

describe("image resolution", () => {
  it("replaces the DPI in a JPEG that already has one", () => {
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 72, 0, 72, 0, 0, 0xff, 0xd9]);
    const out = setJpegDpi(jpeg, 300);
    expect(out).toHaveLength(jpeg.length);
    expect([...out.subarray(13, 18)]).toEqual([1, 1, 44, 1, 44]);
  });

  it("adds the DPI to a JPEG without one", () => {
    const out = setJpegDpi(Uint8Array.from([0xff, 0xd8, 0xff, 0xdb, 0, 2, 0xff, 0xd9]), 300);
    expect([...out.subarray(0, 4)]).toEqual([0xff, 0xd8, 0xff, 0xe0]);
    expect([...out.subarray(13, 18)]).toEqual([1, 1, 44, 1, 44]);
    expect([...out.subarray(20)]).toEqual([0xff, 0xdb, 0, 2, 0xff, 0xd9]);
  });

  it("adds a valid pHYs chunk to a PNG after its header", () => {
    const header = new Uint8Array(33);
    const out = setPngDpi(Uint8Array.from([...header, 7, 7]), 300);
    const view = new DataView(out.buffer);
    expect(new TextDecoder().decode(out.subarray(37, 41))).toBe("pHYs");
    expect(view.getUint32(41)).toBe(11811);
    expect(view.getUint32(50)).toBe(0x78a53f76);
    expect([...out.subarray(54)]).toEqual([7, 7]);
  });
});

describe("createPdf", () => {
  it("writes correct offsets, page sizes and cut lines", async () => {
    const jpeg = new Uint8Array(deflateSync("not a real picture"));
    const page = { jpeg, width: 3000, height: 1500, trim: { x: 30, y: 60, width: 2900, height: 1400 } };
    const text = new TextDecoder("latin1").decode(await createPdf([page, page]).arrayBuffer());

    expect(text).toContain("/Count 2 /Kids [3 0 R 6 0 R]");
    expect(text).toContain("/MediaBox [0 0 720 360]");
    expect(text).toContain("/TrimBox [7.2 9.6 703.2 345.6]");
    const table = Number(/startxref\n(\d+)/.exec(text)?.[1]);
    expect(text.slice(table, table + 4)).toBe("xref");
    const offsets = [...text.slice(table).matchAll(/^(\d{10}) 00000 n/gm)].map(([, offset]) => Number(offset));
    expect(offsets).toHaveLength(8);
    offsets.forEach((offset, i) => expect(text.slice(offset)).toMatch(new RegExp(`^${i + 1} 0 obj\n`)));
  });
});

describe("toValidXml", () => {
  it("drops characters that would stop the picture loading, and keeps the rest", () => {
    expect(toValidXml("a\u0000b\u000bc\ud83d")).toBe("abc\ufffd");
    expect(toValidXml("line\nnext\ttab ❤️ &amp;")).toBe("line\nnext\ttab ❤️ &amp;");
  });
});
