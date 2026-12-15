import React from "react";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/format";

// Mobile-friendly list card used instead of table rows on small screens.
export default function RecordListCard({ title, amount, rows = [], onEdit, onDelete, canManage = true }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium text-foreground">{title}</p>
        <p className="shrink-0 font-semibold text-foreground">{formatCurrency(amount)}</p>
      </div>

      {rows.length > 0 && (
        <div className="mt-2 space-y-1">
          {rows.map((r) => (
            <div key={r.label} className="flex items-start justify-between gap-3 text-sm">
              <span className="text-muted-foreground">{r.label}</span>
              <span className="text-right text-foreground">{r.value}</span>
            </div>
          ))}
        </div>
      )}

      {canManage && (
        <div className="mt-3 flex gap-2">
          <Button variant="outline" onClick={onEdit} className="flex-1">
            <Pencil className="h-4 w-4 mr-1.5" /> Edit
          </Button>
          <Button
            variant="ghost"
            onClick={onDelete}
            className="flex-1 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
          >
            <Trash2 className="h-4 w-4 mr-1.5" /> Delete
          </Button>
        </div>
      )}
    </div>
  );
}