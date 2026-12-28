import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

/** A speech bubble creased down the middle like a folded card. */
export function LogoMark({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={cn("size-8 shrink-0", className)}
      style={style}
    >
      <rect width="32" height="32" rx="9" fill="#0f5c4d" />
      <path d="M16 8H10a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3v4l5-4h1Z" fill="#e89d8c" />
      <path d="M16 8h6a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-6Z" fill="#faf9f6" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="font-serif text-lg leading-none whitespace-nowrap sm:text-xl font-semibold tracking-tight text-primary">
        Social Greetings
      </span>
    </span>
  );
}
