import React from "react";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

// Balance figure for summary cards and tables: green surplus, red deficit.
export default function BalanceAmount({ amount, className }) {
  const value = Number(amount) || 0;
  const isDeficit = value < 0;
  return (
    <span
      className={cn(
        "numeric",
        isDeficit ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400",
        className
      )}
    >
      {isDeficit ? `Deficit: ${formatCurrency(Math.abs(value))}` : formatCurrency(value)}
    </span>
  );
}