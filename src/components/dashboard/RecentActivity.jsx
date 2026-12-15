import React from "react";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const TYPES = {
  contribution: {
    icon: ArrowUpRight,
    className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
    amountClass: "text-emerald-700 dark:text-emerald-400",
  },
  expense: {
    icon: ArrowDownLeft,
    className: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400",
    amountClass: "text-rose-600 dark:text-rose-400",
  },
};

// Latest saved records — built only from real contribution and expense entries.
export default function RecentActivity({ items }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((item) => {
        const meta = TYPES[item.type] || TYPES.contribution;
        const Icon = meta.icon;
        return (
          <li
            key={item.id}
            className="flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-muted/40"
          >
            <span
              className={cn(
                "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                meta.className
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
              <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className={cn("numeric text-sm font-semibold", meta.amountClass)}>
                {formatCurrency(item.amount)}
              </p>
              <p className="text-[11px] text-muted-foreground">{formatDate(item.date)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}