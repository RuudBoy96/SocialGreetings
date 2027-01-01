import type { ReactNode } from "react";

export function PageIntro({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="max-w-2xl">
      <h1 className="font-serif text-4xl font-medium tracking-tight text-primary sm:text-5xl">{title}</h1>
      {children ? <div className="mt-4 text-lg leading-relaxed text-muted-foreground">{children}</div> : null}
    </div>
  );
}
