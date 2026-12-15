import React from "react";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

// Renders a net balance: positive amounts as-is, negatives clearly as a deficit.
export default function BalanceValue({ amount, className, prefix = "" }) {
  const value = Number(amount) || 0;
  const isDeficit = value < 0;
  return (
    <span className={cn(isDeficit ? "text-rose-600 dark:text-rose-400" : "text-foreground", className)}>
      {isDeficit
        ? `${prefix}Deficit: ${formatCurrency(Math.abs(value))}`
        : `${prefix}${formatCurrency(value)}`}
    </span>
  );
}