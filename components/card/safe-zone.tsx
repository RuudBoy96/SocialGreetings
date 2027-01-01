import { PANEL_WIDTH } from "@/lib/card/types";
import type { CardFormat } from "@/lib/print/formats";

/** Marks the area that is sure to survive cutting. Shown on screen only, never printed. */
export function SafeZone({ format }: { format: CardFormat }) {
  const inset = (format.safeMarginMm / format.widthMm) * PANEL_WIDTH;
  return (
    <div
      aria-hidden="true"
      data-safe-zone=""
      style={{
        position: "absolute",
        inset,
        border: "1.5px dashed #d6336c",
        borderRadius: 2,
        boxShadow: "0 0 0 40px rgb(214 51 108 / 14%)",
      }}
    />
  );
}
