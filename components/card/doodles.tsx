import { useId } from "react";

const TILE = 210;

/** Our own line drawings, each on a 24 x 24 grid. */
const HEART = "M12 20C5.5 15.4 3 12 3 8.6 3 5.9 5 4 7.4 4 9.4 4 11 5.1 12 7c1-1.9 2.6-3 4.6-3C19 4 21 5.9 21 8.6c0 3.4-2.5 6.8-9 11.4Z";
const CUP = "M4 9.5h12.5V15a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM16.5 11.5h1.8a2.4 2.4 0 0 1 0 4.8h-2M8 3.2c-1.2 1.4 1.2 2.2 0 3.8M12.4 3.2c-1.2 1.4 1.2 2.2 0 3.8";
const ENVELOPE = "M3 6.5h18v12H3ZM3.4 7l8.6 6.6L20.6 7M3.4 18l5.7-6.4M20.6 18l-5.7-6.4";
const STAR = "M12 3.4c.8 0 1.9 4.6 2.6 5.1.7.6 5.6.6 5.8 1.4.3.8-3.8 3.4-4.1 4.2-.3.9 1.3 5.3.6 5.8-.7.5-4-2.7-4.9-2.7s-4.2 3.2-4.9 2.7c-.7-.5.9-4.9.6-5.8-.3-.8-4.4-3.4-4.1-4.2.2-.8 5.1-.8 5.8-1.4.7-.5 1.8-5.1 2.6-5.1Z";
const PAPER_PLANE = "M2.8 11.2 21.2 3.6 15.6 20l-4.4-6.2ZM21.2 3.6l-10 10.2v5.6l2.5-2.4";
const SPEECH = "M5.5 4.8h13A2.5 2.5 0 0 1 21 7.3v6.2a2.5 2.5 0 0 1-2.5 2.5h-7.3l-4.4 3.8V16H5.5A2.5 2.5 0 0 1 3 13.5V7.3a2.5 2.5 0 0 1 2.5-2.5ZM8 9h8M8 12h4.6";
const DOT = "M12 10.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z";

/** Position, size and tilt of each drawing in one repeating tile. All of them stay inside it. */
const DOODLES = [
  [HEART, 10, 10, 24, -14], [CUP, 55, 6, 27, 8], [STAR, 101, 14, 20, 20], [SPEECH, 137, 7, 26, -10],
  [ENVELOPE, 178, 14, 24, 14], [PAPER_PLANE, 28, 48, 26, 6], [DOT, 64, 42, 18, 0], [ENVELOPE, 88, 48, 25, -12],
  [HEART, 128, 48, 17, 12], [CUP, 160, 50, 26, 14], [STAR, 8, 90, 20, -10], [SPEECH, 48, 84, 25, 8],
  [HEART, 92, 90, 21, 18], [PAPER_PLANE, 126, 84, 26, -10], [DOT, 160, 90, 18, 0], [STAR, 182, 88, 19, 12],
  [CUP, 26, 128, 26, -10], [DOT, 66, 122, 18, 0], [ENVELOPE, 86, 128, 24, 10], [HEART, 126, 126, 18, -16],
  [SPEECH, 154, 128, 25, -6], [DOT, 188, 132, 18, 0], [HEART, 8, 172, 20, 12], [PAPER_PLANE, 48, 166, 26, -6],
  [STAR, 92, 172, 21, 0], [CUP, 128, 166, 25, 10], [ENVELOPE, 172, 170, 24, -14],
] as const;

/** Our own chat wallpaper. It stays sharp in print because it is drawn, not a photo. */
export function Doodles({ color }: { color: string }) {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      width="100%"
      height="100%"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    >
      <defs>
        <pattern id={id} width={TILE} height={TILE} patternUnits="userSpaceOnUse">
          <g fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
            {DOODLES.map(([drawing, x, y, size, tilt], i) => (
              <path
                key={i}
                d={drawing}
                transform={`translate(${x} ${y}) rotate(${tilt} ${size / 2} ${size / 2}) scale(${size / 24})`}
                strokeWidth={(1.3 * 24) / size}
              />
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
