"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { type ChangeEvent, type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  CENTRE_CROP,
  type Crop,
  cropPhoto,
  cropSquare,
  MAX_ZOOM,
  moveCrop,
  openPhoto,
  PHOTO_TYPES,
  PhotoError,
  type PhotoProblem,
} from "@/lib/card/photo";

const PREVIEW = 144;
const PROBLEMS: Record<PhotoProblem, string> = {
  type: "Please choose a JPG, PNG or WebP photo.",
  size: "That photo is over 5MB. Please choose a smaller one.",
  unreadable: "We couldn’t open that photo. Please try another one.",
};
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-0.05, 0],
  ArrowRight: [0.05, 0],
  ArrowUp: [0, -0.05],
  ArrowDown: [0, 0.05],
};

/** Opens and crops the header photo on this device. Only the cropped copy is passed on. */
export function PhotoPicker({
  photo: saved,
  onChange,
}: {
  photo?: string;
  onChange: (photo: string | undefined) => void;
}) {
  const [photo, setPhoto] = useState<HTMLCanvasElement>();
  const [crop, setCrop] = useState<Crop>(CENTRE_CROP);
  const [problem, setProblem] = useState<PhotoProblem>();
  const input = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const latest = useRef(0);
  const drag = useRef<{ x: number; y: number }>(undefined);
  const save = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(save.current), []);

  useEffect(() => {
    const context = preview.current?.getContext("2d");
    if (!photo || !context) return;
    const { left, top, size } = cropSquare(photo.width, photo.height, crop);
    context.imageSmoothingQuality = "high";
    context.drawImage(photo, left, top, size, size, 0, 0, PREVIEW * 2, PREVIEW * 2);
  }, [photo, crop]);

  const changeCrop = (next: Crop) => {
    if (!photo) return;
    setCrop(next);
    clearTimeout(save.current);
    save.current = setTimeout(() => onChange(cropPhoto(photo, next)), 100);
  };
  const move = (byX: number, byY: number) => photo && changeCrop(moveCrop(photo.width, photo.height, crop, byX, byY));

  const choose = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    target.value = ""; // So the same file can be chosen again.
    if (!file) return;
    const attempt = ++latest.current;
    setProblem(undefined);
    try {
      const opened = await openPhoto(file);
      if (attempt !== latest.current) return;
      clearTimeout(save.current);
      setPhoto(opened);
      setCrop(CENTRE_CROP);
      onChange(cropPhoto(opened, CENTRE_CROP));
    } catch (error) {
      if (attempt === latest.current) setProblem(error instanceof PhotoError ? error.problem : "unreadable");
    }
  };
  const remove = () => {
    latest.current++;
    clearTimeout(save.current);
    setPhoto(undefined);
    setProblem(undefined);
    onChange(undefined);
    input.current?.focus();
  };

  const handleKey = (event: KeyboardEvent) => {
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    move(...step);
  };
  const handleDrag = (event: PointerEvent) => {
    const from = drag.current;
    if (!from) return;
    move((from.x - event.clientX) / PREVIEW, (from.y - event.clientY) / PREVIEW);
    drag.current = { x: event.clientX, y: event.clientY };
  };

  return (
    <div className="grid gap-4">
      {(photo || saved) && (
        <div className="flex flex-wrap items-center gap-5">
          <div
            role="group"
            tabIndex={0}
            aria-label="Photo position. Drag it, or use the arrow keys."
            onKeyDown={handleKey}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { x: event.clientX, y: event.clientY };
            }}
            onPointerMove={handleDrag}
            onPointerUp={() => (drag.current = undefined)}
            onPointerCancel={() => (drag.current = undefined)}
            className="shrink-0 cursor-grab touch-none overflow-hidden rounded-full border outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing"
            style={{ width: PREVIEW, height: PREVIEW }}
          >
            {photo ? (
              <canvas ref={preview} width={PREVIEW * 2} height={PREVIEW * 2} className="size-full" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- the saved photo is a local data URL
              <img src={saved} alt="" className="size-full object-cover" />
            )}
          </div>
          {photo && <label className="grid min-w-40 flex-1 gap-2 text-sm font-semibold">
            Zoom
            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.05}
              value={crop.zoom}
              onChange={({ target }) => changeCrop({ ...crop, zoom: Number(target.value) })}
              className="h-11 w-full cursor-pointer accent-primary"
            />
          </label>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <label className="relative inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-primary/25 bg-card px-5 text-sm font-semibold text-primary hover:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
          <ImagePlus aria-hidden="true" className="size-4" />
          {photo || saved ? "Change photo" : "Add a photo"}
          <input
            ref={input}
            type="file"
            accept={PHOTO_TYPES.join()}
            onChange={choose}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        {(photo || saved) && (
          <Button variant="ghost" onClick={remove}>
            <Trash2 aria-hidden="true" /> Reset to initials
          </Button>
        )}
      </div>
      {problem && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {PROBLEMS[problem]}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        JPG, PNG or WebP, up to 5MB. Your photo stays on this device. It is only sent as part of the finished card
        picture, which goes to our print partner when you check out.
      </p>
    </div>
  );
}
