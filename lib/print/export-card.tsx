import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

import { type Bleed, CardPanel } from "@/components/card/card-panel";
import { fitCollage } from "@/lib/card/collage";
import { fitMessage } from "@/lib/card/message";
import { type CardDesign, PANEL_WIDTH } from "@/lib/card/types";
import { loadEmoji } from "@/lib/emoji";
import type { ChatStats } from "@/lib/stats/types";

import { type CardFormat, DPI, type PanelPlacement, type Sheet, sheetTrim } from "./formats";
import { setJpegDpi, setPngDpi } from "./metadata";
import { createPdf } from "./pdf";
import { embeddedFonts, toSvgUrl } from "./svg";

export type ExportType = "jpeg" | "png" | "pdf";

const JPEG_QUALITY = 0.95;
const MAX_DRAWS = 12;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A panel at its exact printed size, with one CSS pixel for each printed pixel. */
function PrintPanel({ placement, design, stats }: { placement: PanelPlacement; design: CardDesign; stats: ChatStats }) {
  const { side, bleed, trim } = placement;
  const scale = trim.width / PANEL_WIDTH;
  const units = (px: number) => px / scale;
  const edges: Bleed = {
    top: units(trim.y - bleed.y),
    left: units(trim.x - bleed.x),
    right: units(bleed.x + bleed.width - trim.x - trim.width),
    bottom: units(bleed.y + bleed.height - trim.y - trim.height),
  };
  return (
    <div style={{ width: bleed.width, height: bleed.height, overflow: "hidden", background: "#ffffff" }}>
      <div style={{ width: units(bleed.width), transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <CardPanel side={side} design={design} stats={stats} height={units(trim.height)} bleed={edges} />
      </div>
    </div>
  );
}

function sameImage(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

/**
 * Safari can report an SVG as loaded before the fonts and photo inside it are ready, so
 * this draws until two results in a row match.
 */
async function drawPanel(context: CanvasRenderingContext2D, node: HTMLElement, { bleed }: PanelPlacement, fonts: string) {
  const { x, y, width, height } = bleed;
  const image = new Image();
  image.src = toSvgUrl(node, width, height, fonts);
  await image.decode();
  let previous: Uint8ClampedArray | undefined;
  for (let i = 0; i < MAX_DRAWS; i++) {
    context.fillStyle = "#ffffff";
    context.fillRect(x, y, width, height);
    context.drawImage(image, x, y, width, height);
    const pixels = context.getImageData(x, y, width, height).data;
    if (previous && sameImage(previous, pixels)) return;
    previous = pixels;
    await wait(60);
  }
  throw new Error("The card image did not finish loading.");
}

function toBytes(canvas: HTMLCanvasElement, type: "jpeg" | "png"): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), reject);
        else reject(new Error("This browser could not make the card image."));
      },
      `image/${type}`,
      JPEG_QUALITY,
    );
  });
}

async function renderSheet(sheet: Sheet, design: CardDesign, stats: ChatStats): Promise<HTMLCanvasElement> {
  const host = document.createElement("div");
  host.inert = true;
  host.style.cssText = "position:fixed;left:-20000px;top:0;pointer-events:none";
  document.body.append(host);
  const root = createRoot(host);
  try {
    flushSync(() =>
      root.render(
        sheet.panels.map((placement) => (
          <PrintPanel key={placement.side} placement={placement} design={design} stats={stats} />
        )),
      ),
    );
    host.getBoundingClientRect(); // Starts loading any font the card needs.
    await document.fonts.ready;
    await Promise.all(Array.from(host.querySelectorAll("img"), (image) => image.decode()));

    const canvas = document.createElement("canvas");
    canvas.width = sheet.width;
    canvas.height = sheet.height;
    const context = canvas.getContext("2d", { alpha: false, colorSpace: "srgb", willReadFrequently: true });
    if (!context) throw new Error("This browser could not make the card image.");
    const fonts = await embeddedFonts();
    for (const [i, placement] of sheet.panels.entries()) {
      await drawPanel(context, host.children[i] as HTMLElement, placement, fonts);
    }
    return canvas;
  } finally {
    root.unmount();
    host.remove();
  }
}

/**
 * Makes the print files on the customer's device at 300 DPI. Returns one image for each
 * sheet of the format, or a single PDF with one page for each sheet.
 */
export async function exportCard({
  design,
  stats,
  format,
  type,
}: {
  design: CardDesign;
  stats: ChatStats;
  format: CardFormat;
  type: ExportType;
}): Promise<Blob[]> {
  if (!fitMessage(design.message).fits) throw new Error("The message is too long to print.");
  const { bubbles, density } = design.collage;
  if (design.front === "love-collage" && fitCollage(bubbles, density).state === "too-full") {
    throw new Error("There are too many bubbles to print.");
  }
  await loadEmoji(
    JSON.stringify([
      design.recipient,
      design.pill,
      design.message,
      bubbles,
      stats.people,
      stats.petNames.names,
      stats.affectionEmojis,
    ]),
  );
  const files: Uint8Array<ArrayBuffer>[] = [];
  for (const sheet of format.sheets) {
    const canvas = await renderSheet(sheet, design, stats);
    files.push(
      type === "png"
        ? setPngDpi(await toBytes(canvas, "png"), DPI)
        : setJpegDpi(await toBytes(canvas, "jpeg"), DPI),
    );
    canvas.width = canvas.height = 0; // Frees the memory straight away on phones.
  }
  if (type !== "pdf") return files.map((file) => new Blob([file], { type: `image/${type}` }));
  const pages = format.sheets.map((sheet, i) => ({
    jpeg: files[i] ?? new Uint8Array(),
    width: sheet.width,
    height: sheet.height,
    trim: sheetTrim(sheet),
  }));
  return [createPdf(pages)];
}
