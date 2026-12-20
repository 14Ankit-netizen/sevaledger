import React from "react";
import { cn } from "@/lib/utils";

// Shared page heading: small eyebrow, title, supporting line and page actions.
export default function PageHeader({ eyebrow, title, description, actions, titleClassName }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 flex-1">
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
        )}
        <h1
          className={cn(
            "mt-1.5 font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]",
            titleClassName
          )}
        >
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}