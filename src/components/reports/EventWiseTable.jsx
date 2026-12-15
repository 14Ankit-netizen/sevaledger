import React from "react";
import { formatCurrency, formatDate } from "@/lib/format";
import BalanceAmount from "@/components/BalanceAmount";

// Event-wise comparison, plus a total row so the table always reconciles
// with the summary cards above it.
export default function EventWiseTable({ rows, unassigned, totals }) {
  const showUnassigned = Boolean(unassigned && unassigned.count > 0);

  return (
    <div className="surface overflow-hidden">
      <div className="border-b border-border px-5 py-4">
        <h2 className="font-heading text-[15px] font-semibold text-foreground">Event-wise Summary</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Contributions and expenses for each event in the selected period
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="px-5 py-8 text-sm text-muted-foreground">No events match this filter.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                <th className="px-5 py-3 font-semibold">Event Name</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 text-right font-semibold">Contributions</th>
                <th className="px-4 py-3 text-right font-semibold">Expenses</th>
                <th className="px-5 py-3 text-right font-semibold">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-muted/40">
                  <td className="max-w-[240px] truncate px-5 py-3.5 font-medium text-foreground">
                    {r.event_name}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">
                    {formatDate(r.event_date)}
                  </td>
                  <td className="numeric whitespace-nowrap px-4 py-3.5 text-right font-medium text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(r.contributions)}
                  </td>
                  <td className="numeric whitespace-nowrap px-4 py-3.5 text-right font-medium text-rose-600 dark:text-rose-400">
                    {formatCurrency(r.expenses)}
                  </td>
                  <td className="numeric whitespace-nowrap px-5 py-3.5 text-right font-semibold">
                    <BalanceAmount amount={r.balance} />
                  </td>
                </tr>
              ))}
              {showUnassigned && (
                <tr className="bg-muted/30">
                  <td className="px-5 py-3.5 font-medium text-muted-foreground" colSpan={2}>
                    Not linked to an event
                  </td>
                  <td className="numeric px-4 py-3.5 text-right text-muted-foreground">
                    {formatCurrency(unassigned.contributions)}
                  </td>
                  <td className="numeric px-4 py-3.5 text-right text-muted-foreground">
                    {formatCurrency(unassigned.expenses)}
                  </td>
                  <td className="numeric px-5 py-3.5 text-right">
                    <BalanceAmount amount={unassigned.contributions - unassigned.expenses} />
                  </td>
                </tr>
              )}
            </tbody>
            {totals && (
              <tfoot>
                <tr className="border-t border-border bg-muted/50 font-semibold">
                  <td className="px-5 py-3.5 text-foreground" colSpan={2}>
                    Total
                  </td>
                  <td className="numeric whitespace-nowrap px-4 py-3.5 text-right text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(totals.contributions)}
                  </td>
                  <td className="numeric whitespace-nowrap px-4 py-3.5 text-right text-rose-600 dark:text-rose-400">
                    {formatCurrency(totals.expenses)}
                  </td>
                  <td className="numeric whitespace-nowrap px-5 py-3.5 text-right">
                    <BalanceAmount amount={totals.balance} />
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
}