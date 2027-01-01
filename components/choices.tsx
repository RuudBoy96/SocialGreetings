"use client";

import { useId } from "react";

import { cn } from "@/lib/utils";

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** A CSS background, shown as a small dot. */
  swatch?: string;
}

/** Pick one from a short row of options. */
export function Choices<T extends string>({
  legend,
  hideLegend = false,
  options,
  value,
  onChange,
  className,
}: {
  legend: string;
  hideLegend?: boolean;
  options: Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={hideLegend ? "sr-only" : "mb-2 text-sm font-semibold"}>{legend}</legend>
      <div className={cn("flex flex-wrap gap-2", className)}>
        {options.map((option) => (
          <label
            key={option.value}
            className="relative inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium hover:bg-muted has-checked:border-primary has-checked:text-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer appearance-none rounded-full outline-none"
            />
            {option.swatch && (
              <span aria-hidden="true" className="size-3.5 rounded-full border border-black/10" style={{ background: option.swatch }} />
            )}
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
