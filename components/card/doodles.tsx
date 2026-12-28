import {
  Cake,
  Camera,
  Cat,
  Coffee,
  Flower,
  Gift,
  Headphones,
  Heart,
  House,
  IceCreamCone,
  Mail,
  Moon,
  PartyPopper,
  Pizza,
  Plane,
  Rose,
  Sparkles,
  Star,
  Sun,
  Umbrella,
} from "lucide-react";
import { useId } from "react";

const TILE = 210;

/** Position, size and tilt of each doodle in one repeating tile. */
const DOODLES = [
  [Heart, 12, 10, 24, -14], [Cake, 56, 6, 27, 8], [Star, 103, 14, 18, 20], [Coffee, 138, 8, 25, -10],
  [Mail, 178, 14, 22, 14], [Plane, 30, 48, 25, 6], [Gift, 78, 46, 24, -12], [Moon, 120, 46, 20, 10],
  [Pizza, 158, 50, 25, 16], [Camera, 8, 88, 24, 10], [Flower, 54, 86, 22, 0], [Heart, 95, 86, 17, 18],
  [Headphones, 128, 84, 25, -8], [Sun, 176, 90, 23, 0], [Cat, 28, 128, 26, -8], [Sparkles, 74, 124, 20, 0],
  [IceCreamCone, 110, 124, 24, 14], [House, 150, 126, 24, -6], [Heart, 188, 130, 15, -20],
  [Umbrella, 10, 170, 23, 12], [Rose, 50, 164, 26, -6], [PartyPopper, 92, 166, 25, 0],
  [Star, 136, 168, 16, -12], [Plane, 170, 166, 24, -16],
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
          {DOODLES.map(([Icon, x, y, size, tilt], i) => (
            <g key={i} transform={`rotate(${tilt} ${x + size / 2} ${y + size / 2})`}>
              <Icon x={x} y={y} width={size} height={size} color={color} strokeWidth={1.4} />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
