"use client";

import {
  animate,
  motion,
  type MotionValue,
  useInView,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import { Pause, Play } from "lucide-react";
import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { type CardDesign, PANEL_WIDTH } from "@/lib/card/types";
import { type CardFormat, type PanelSide, PRODIGI_7X5 } from "@/lib/print/formats";
import type { ChatStats } from "@/lib/stats/types";
import { cn } from "@/lib/utils";

import { CardPanel } from "./card/card-panel";
import { SafeZone } from "./card/safe-zone";

export type CardView = "front" | "inside" | "back";

/** Paper thickness, a little more than life size so the edge can be seen. */
const PAPER = 2;
const OPEN_ANGLE = -164;
/** The cover never sits perfectly flat on a real card. */
const CLOSED_ANGLE = -4;
const CLOSED_ZOOM = 1.2;
const STAGE_WIDTH = PANEL_WIDTH * 2 + 40;
const AUTO_PLAY_MS = 4200;

const REST: Record<CardView, { x: number; rotateX: number; rotateY: number; scale: number }> = {
  front: { x: 0, rotateX: 5, rotateY: -15, scale: CLOSED_ZOOM },
  inside: { x: PANEL_WIDTH / 2, rotateX: 9, rotateY: 0, scale: 1 },
  back: { x: 0, rotateX: 5, rotateY: 166, scale: CLOSED_ZOOM },
};

const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .35 0 0 0 0 .3 0 0 0 0 .25 0 0 0 .5 -.12"/></filter><rect width="220" height="220" filter="url(#n)"/></svg>',
)}")`;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeToMotionSetting(listener: () => void) {
  const query = matchMedia(REDUCED_MOTION);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

const fill: CSSProperties = { position: "absolute", inset: 0 };

function Face({
  z,
  flipped = false,
  angle,
  hidden,
  children,
}: {
  z: number;
  flipped?: boolean;
  /** How far the sheet has turned away from the viewer, in degrees. */
  angle: MotionValue<number>;
  hidden: boolean;
  children: ReactNode;
}) {
  // Backs up `backface-visibility`, which some browsers ignore. The margin stops a face
  // vanishing early, because perspective shifts the exact angle where it turns edge-on.
  const visibility = useTransform(angle, (degrees) => {
    const facing = Math.cos((degrees * Math.PI) / 180) * (flipped ? -1 : 1);
    return facing > -0.15 ? "visible" : "hidden";
  });
  return (
    <motion.div
      aria-hidden={hidden}
      style={{
        ...fill,
        visibility,
        overflow: "hidden",
        borderRadius: 2,
        background: "#ffffff",
        backfaceVisibility: "hidden",
        WebkitBackfaceVisibility: "hidden",
        transform: `translateZ(${z}px)${flipped ? " rotateY(180deg)" : ""}`,
      }}
    >
      {children}
      <div style={{ ...fill, backgroundImage: GRAIN, opacity: 0.16 }} />
    </motion.div>
  );
}

/** The thin sides of a sheet of card, from `z` down to `z - PAPER`. */
function PaperEdges({ z, height }: { z: number; height: number }) {
  const side: CSSProperties = { position: "absolute", background: "#e4ddd2" };
  return (
    <div aria-hidden="true" style={{ ...fill, transformStyle: "preserve-3d", transform: `translateZ(${z}px)` }}>
      <div style={{ ...side, top: 0, right: 0, width: PAPER, height, transformOrigin: "right", transform: "rotateY(-90deg)" }} />
      <div style={{ ...side, left: 0, top: 0, width: PANEL_WIDTH, height: PAPER, transformOrigin: "top", transform: "rotateX(-90deg)" }} />
      <div style={{ ...side, left: 0, bottom: 0, width: PANEL_WIDTH, height: PAPER, transformOrigin: "bottom", transform: "rotateX(90deg)", background: "#d3cabc" }} />
    </div>
  );
}

export interface Card3DPreviewProps {
  design: CardDesign;
  stats: ChatStats;
  format?: CardFormat;
  /** Pass `view` and `onViewChange` together to control the card from outside. */
  view?: CardView;
  onViewChange?: (view: CardView) => void;
  /** Also opens while a mouse is over the card. */
  openOnHover?: boolean;
  /** Opens and closes by itself until someone uses the card. */
  autoPlay?: boolean;
  /** A slider for moving between the front, the inside and the back. */
  scrubber?: boolean;
  showSafeZone?: boolean;
  className?: string;
}

/** A folded paper card that tilts with the mouse and opens on its spine. */
export function Card3DPreview({
  design,
  stats,
  format = PRODIGI_7X5,
  view: controlledView,
  onViewChange,
  openOnHover = false,
  autoPlay = false,
  scrubber = false,
  showSafeZone = false,
  className,
}: Card3DPreviewProps) {
  const views: CardView[] = ["front", "inside", "back"];
  const viewNames: Record<CardView, string> = { front: "Front", inside: "Inside", back: "Back" };
  const [ownView, setOwnView] = useState<CardView>("front");
  const [playing, setPlaying] = useState(autoPlay);
  const [hovering, setHovering] = useState(false);
  const [scale, setScale] = useState<number>();
  const stage = useRef<HTMLDivElement>(null);
  const inView = useInView(stage, { amount: 0.4 });
  const reducedMotion = useSyncExternalStore(
    subscribeToMotionSetting,
    () => matchMedia(REDUCED_MOTION).matches,
    () => false,
  );

  const view = controlledView ?? ownView;
  const isOpen = view === "inside";
  const height = Math.round((PANEL_WIDTH * format.heightMm) / format.widthMm);
  const stageHeight = height * CLOSED_ZOOM + 70;

  const setView = (next: CardView) => {
    setOwnView(next);
    onViewChange?.(next);
  };

  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    const measure = () => setScale(element.clientWidth / STAGE_WIDTH);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const x = useMotionValue(REST[view].x);
  const turnX = useMotionValue(REST[view].rotateX);
  const turnY = useMotionValue(REST[view].rotateY);
  const zoom = useMotionValue(REST[view].scale);
  const cover = useMotionValue(isOpen ? OPEN_ANGLE : CLOSED_ANGLE);

  useEffect(() => {
    const rest = REST[view];
    const spring = reducedMotion
      ? { duration: 0 }
      : ({ type: "spring", stiffness: 58, damping: 15, mass: 1 } as const);
    const running = [
      animate(x, rest.x, spring),
      animate(turnX, rest.rotateX, spring),
      animate(turnY, rest.rotateY, spring),
      animate(zoom, rest.scale, spring),
      animate(cover, view === "inside" ? OPEN_ANGLE : CLOSED_ANGLE, spring),
    ];
    return () => running.forEach((animation) => animation.stop());
  }, [view, reducedMotion, x, turnX, turnY, zoom, cover]);

  const coverAngle = useTransform(() => turnY.get() + cover.get());
  const coverInsideAngle = useTransform(() => (cover.get() > CLOSED_ANGLE - 1 ? 0 : coverAngle.get()));

  const autoPlaying = playing && inView && !hovering && !reducedMotion;
  useEffect(() => {
    if (!autoPlaying) return;
    const timer = setInterval(() => {
      const next = view === "front" ? "inside" : "front";
      setOwnView(next);
      onViewChange?.(next);
    }, AUTO_PLAY_MS);
    return () => clearInterval(timer);
  }, [autoPlaying, view, onViewChange]);

  const tiltSpring = { stiffness: 120, damping: 18 };
  const tiltX = useSpring(0, tiltSpring);
  const tiltY = useSpring(0, tiltSpring);

  const handlePointerMove = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || reducedMotion) return;
    const box = event.currentTarget.getBoundingClientRect();
    tiltX.set(-((event.clientY - box.top) / box.height - 0.5) * 12);
    tiltY.set(((event.clientX - box.left) / box.width - 0.5) * 16);
  };
  const handlePointerLeave = (event: PointerEvent) => {
    tiltX.set(0);
    tiltY.set(0);
    setHovering(false);
    if (openOnHover && event.pointerType === "mouse") setView("front");
  };

  // Shading follows the real angle of the cover, so it also looks right half open.
  const coverShade = useTransform(cover, [OPEN_ANGLE, -90, CLOSED_ANGLE], [0.05, 0.34, 0]);
  const insideShade = useTransform(cover, [OPEN_ANGLE, -60, CLOSED_ANGLE], [0, 0.18, 0.5]);
  const crease = useTransform(cover, [OPEN_ANGLE, CLOSED_ANGLE], [1, 0.4]);
  const shadowWidth = useTransform(cover, [OPEN_ANGLE, CLOSED_ANGLE], [PANEL_WIDTH * 1.95, PANEL_WIDTH * 1.1]);

  const shadowLift = useTransform(cover, [OPEN_ANGLE, CLOSED_ANGLE], [-44, -4]);

  const panel = (side: PanelSide, animateIn = false) => (
    <>
      <CardPanel key={design.theme} side={side} design={design} stats={stats} height={height} animate={animateIn} />
      {showSafeZone && <SafeZone format={format} />}
    </>
  );
  const creaseShadow = (edge: "left" | "right") => (
    <motion.div
      aria-hidden="true"
      style={{
        ...fill,
        opacity: crease,
        background: `linear-gradient(to ${edge === "left" ? "right" : "left"}, rgb(40 30 20 / 34%), rgb(40 30 20 / 10%) 3%, transparent 14%)`,
      }}
    />
  );

  return (
    <div className={cn("w-full", className)}>
      <div
        ref={stage}
        onPointerMove={handlePointerMove}
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          setHovering(true);
          if (openOnHover) setView("inside");
        }}
        onPointerLeave={handlePointerLeave}
        className="relative w-full transition-opacity duration-500"
        style={{ aspectRatio: `${STAGE_WIDTH} / ${stageHeight}`, opacity: scale ? 1 : 0 }}
      >
        <div
          className="pointer-events-none absolute top-0 left-0 origin-top-left select-none"
          style={{ width: STAGE_WIDTH, height: stageHeight, transform: `scale(${scale ?? 0.5})` }}
        >
          <motion.div
            aria-hidden="true"
            className="absolute left-1/2 rounded-[50%] blur-2xl"
            style={{
              width: shadowWidth,
              x: "-50%",
              y: shadowLift,
              bottom: 0,
              height: 54,
              background: "rgb(48 36 26 / 34%)",
            }}
          />
          <div style={{ ...fill, perspective: 2100 }}>
            <motion.div style={{ ...fill, transformStyle: "preserve-3d", rotateX: tiltX, rotateY: tiltY }}>
              <motion.div
                style={{
                  position: "absolute",
                  left: (STAGE_WIDTH - PANEL_WIDTH) / 2,
                  top: (stageHeight - height) / 2 - 10,
                  width: PANEL_WIDTH,
                  height,
                  transformStyle: "preserve-3d",
                  x,
                  rotateX: turnX,
                  rotateY: turnY,
                  scale: zoom,
                }}
              >
                <Face z={0} angle={turnY} hidden={!isOpen}>
                  {panel("inside-right")}
                  {creaseShadow("left")}
                  <motion.div aria-hidden="true" style={{ ...fill, background: "#2a2018", opacity: insideShade }} />
                </Face>
                <Face z={-PAPER} flipped angle={turnY} hidden={view !== "back"}>
                  {panel("back")}
                </Face>
                <PaperEdges z={0} height={height} />

                <motion.div
                  style={{ ...fill, transformStyle: "preserve-3d", transformOrigin: "left center", rotateY: cover }}
                >
                  <Face z={PAPER + 0.6} angle={coverAngle} hidden={view !== "front"}>
                    {panel("front", true)}
                    <motion.div aria-hidden="true" style={{ ...fill, background: "#2a2018", opacity: coverShade }} />
                    <div
                      aria-hidden="true"
                      style={{ ...fill, background: "linear-gradient(to right, rgb(40 30 20 / 26%), rgb(255 255 255 / 22%) 1.4%, rgb(40 30 20 / 10%) 3%, transparent 6%)" }}
                    />
                  </Face>
                  <Face z={0.6} flipped angle={coverInsideAngle} hidden={!isOpen}>
                    {panel("inside-left")}
                    {creaseShadow("right")}
                    <motion.div aria-hidden="true" style={{ ...fill, background: "#2a2018", opacity: coverShade }} />
                  </Face>
                  <PaperEdges z={PAPER + 0.6} height={height} />
                </motion.div>
              </motion.div>
            </motion.div>
          </div>
        </div>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-label={isOpen ? "Close the card" : view === "back" ? "Turn the card over" : "Open the card"}
          onClick={() => {
            setPlaying(false);
            setView(view === "front" ? "inside" : "front");
          }}
          className="absolute inset-0 cursor-pointer rounded-3xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        {autoPlay && !reducedMotion && (
          <button
            type="button"
            aria-label={playing ? "Stop the card opening by itself" : "Let the card open by itself"}
            onClick={() => setPlaying(!playing)}
            className="absolute right-0 bottom-0 grid size-11 place-items-center rounded-full border bg-card/90 text-primary outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {playing ? <Pause aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-4" />}
          </button>
        )}
      </div>
      {scrubber && (
        <div className="mt-4 grid gap-2">
          <label className="grid gap-2 text-sm font-semibold text-primary">
            Card view
            <input
              type="range"
              min={0}
              max={2}
              step={1}
              value={Math.max(0, views.indexOf(view))}
              aria-valuetext={viewNames[view]}
              onChange={({ target }) => {
                setPlaying(false);
                setView(views[Number(target.value)] ?? "front");
              }}
              className="h-11 w-full cursor-pointer accent-primary"
            />
          </label>
          <div className="flex justify-between text-xs font-medium text-muted-foreground">
            {views.map((item) => (
              <button
                key={item}
                type="button"
                className={item === view ? "text-primary" : undefined}
                onClick={() => {
                  setPlaying(false);
                  setView(item);
                }}
              >
                {viewNames[item]}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">Move the slider to see the front, the inside or the back.</p>
        </div>
      )}
    </div>
  );
}
