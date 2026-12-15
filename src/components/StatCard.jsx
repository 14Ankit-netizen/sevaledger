import React from "react";
import { cn } from "@/lib/utils";

const TONES = {
  green: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
  red: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400",
  saffron: "bg-primary/10 text-primary",
  navy: "bg-secondary text-foreground",
};

// One summary card used across the dashboard, contributions, expenses and reports.
export default function StatCard({ icon: Icon, label, value, hint, tone = "saffron", loading }) {
  return (
    <div className="card-lift rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            {label}
          </p>
          <p className="numeric mt-2 text-[22px] font-semibold leading-tight text-foreground sm:text-2xl">
            {loading ? <span className="block h-7 w-24 animate-pulse rounded bg-muted" /> : value}
          </p>
          {hint && <p className="mt-1.5 truncate text-xs text-muted-foreground">{hint}</p>}
        </div>
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
            TONES[tone] || TONES.saffron
          )}
        >
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
    </div>
  );
}