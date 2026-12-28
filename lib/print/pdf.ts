import { type Box, DPI } from "./formats";

export interface PdfPage {
  jpeg: Uint8Array;
  width: number;
  height: number;
  trim: Box;
}

const points = (px: number) => Number(((px / DPI) * 72).toFixed(3));

/** Writes one full-page JPEG per page, with the cut lines recorded as the trim box. */
export function createPdf(pages: PdfPage[]): Blob {
  const encoder = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const offsets: number[] = [];
  let length = 0;
  const write = (data: string | Uint8Array) => {
    const bytes = typeof data === "string" ? encoder.encode(data) : new Uint8Array(data);
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, ...body: (string | Uint8Array)[]) => {
    offsets[id] = length;
    write(`${id} 0 obj\n`);
    body.forEach(write);
    write("\nendobj\n");
  };

  write("%PDF-1.4\n");
  write(Uint8Array.from([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // Marks the file as binary.
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`);
  pages.forEach(({ jpeg, width, height, trim }, i) => {
    const id = 3 + i * 3;
    const [w, h] = [points(width), points(height)];
    // PDF measures up from the bottom of the page.
    const trimBox = [
      trim.x,
      height - trim.y - trim.height,
      trim.x + trim.width,
      height - trim.y,
    ].map(points);
    const drawing = `q ${w} 0 0 ${h} 0 0 cm /Card Do Q`;
    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /BleedBox [0 0 ${w} ${h}] ` +
        `/TrimBox [${trimBox.join(" ")}] /Resources << /XObject << /Card ${id + 1} 0 R >> >> ` +
        `/Contents ${id + 2} 0 R >>`,
    );
    object(
      id + 1,
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB ` +
        `/BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      jpeg,
      "\nendstream",
    );
    object(id + 2, `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`);
  });

  const table = length;
  const rows = offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`);
  write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${rows.join("")}`);
  write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}
