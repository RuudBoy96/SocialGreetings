export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_ZOOM = 4;
/** Three times sharper than the printed photo needs. */
const OUTPUT_SIZE = 512;
/** Large photos are shrunk once, so zooming stays smooth on phones. */
const WORKING_SIZE = 1600;

export type PhotoProblem = "type" | "size" | "unreadable";

export class PhotoError extends Error {
  constructor(readonly problem: PhotoProblem) {
    super(problem);
  }
}

const startsWith = (bytes: Uint8Array, ...expected: number[]) => expected.every((value, i) => bytes[i] === value);

/** Checks the first bytes as well, because a file's name and type can be wrong. */
function looksLikePhoto(bytes: Uint8Array, type: string): boolean {
  if (type === "image/jpeg") return startsWith(bytes, 0xff, 0xd8, 0xff);
  if (type === "image/png") return startsWith(bytes, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  return startsWith(bytes, 0x52, 0x49, 0x46, 0x46) && startsWith(bytes.subarray(8), 0x57, 0x45, 0x42, 0x50);
}

export async function checkPhoto(file: Blob): Promise<void> {
  if (!PHOTO_TYPES.includes(file.type)) throw new PhotoError("type");
  if (file.size > MAX_PHOTO_BYTES) throw new PhotoError("size");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!looksLikePhoto(bytes, file.type)) throw new PhotoError("type");
}

/** The part of the photo inside the circle. `x` and `y` are its middle, from 0 to 1. */
export interface Crop {
  x: number;
  y: number;
  zoom: number;
}

export const CENTRE_CROP: Crop = { x: 0.5, y: 0.5, zoom: 1 };

/** The square to cut out, in photo pixels. It never goes past the edges of the photo. */
export function cropSquare(width: number, height: number, { x, y, zoom }: Crop) {
  const size = Math.min(width, height) / Math.min(MAX_ZOOM, Math.max(1, zoom));
  const place = (middle: number, length: number) => Math.min(length - size, Math.max(0, middle * length - size / 2));
  return { left: place(x, width), top: place(y, height), size };
}

/** Moves the crop by a share of its own width, and stops at the edges of the photo. */
export function moveCrop(width: number, height: number, crop: Crop, byX: number, byY: number): Crop {
  const { size } = cropSquare(width, height, crop);
  const { left, top } = cropSquare(width, height, {
    ...crop,
    x: crop.x + (byX * size) / width,
    y: crop.y + (byY * size) / height,
  });
  return { ...crop, x: (left + size / 2) / width, y: (top + size / 2) / height };
}

function draw(source: CanvasImageSource, from: { left: number; top: number; width: number; height: number }, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new PhotoError("unreadable");
  context.fillStyle = "#ffffff"; // Behind see-through PNGs, since the result is a JPEG.
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(source, from.left, from.top, from.width, from.height, 0, 0, width, height);
  return canvas;
}

/** Opens a photo on this device. Redrawing it also drops hidden data, such as where it was taken. */
export async function openPhoto(file: Blob): Promise<HTMLCanvasElement> {
  await checkPhoto(file);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height) throw new PhotoError("unreadable");
    const scale = Math.min(1, WORKING_SIZE / Math.min(width, height));
    return draw(image, { left: 0, top: 0, width, height }, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  } catch {
    throw new PhotoError("unreadable");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function cropPhoto(photo: HTMLCanvasElement, crop: Crop): string {
  const { left, top, size } = cropSquare(photo.width, photo.height, crop);
  return draw(photo, { left, top, width: size, height: size }, OUTPUT_SIZE, OUTPUT_SIZE).toDataURL("image/jpeg", 0.92);
}
