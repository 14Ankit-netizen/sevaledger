import React, { useEffect, useRef, useState } from "react";
import { apiClient } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Pencil, Trash2, Loader2, Receipt } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import ExpenseFormDialog from "@/components/ExpenseFormDialog";
import RecordListCard from "@/components/RecordListCard";
import { useToast } from "@/components/ui/use-toast";
import usePermissions from "@/hooks/use-permissions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function ExpensesSection({ eventId, onTotalChange }) {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const pendingRef = useRef(null);
  const { toast } = useToast();
  const { canManageExpenses } = usePermissions();

  const sum = (list) => list.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  // Single place where the collection and the total reported to the parent are updated.
  const applyList = (next) => {
    setExpenses(next);
    onTotalChange?.(sum(next));
  };

  const load = (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    apiClient.entities.Expense
      .filter({ event_id: eventId }, "-expense_date", 500)
      .then(applyList)
      .catch((err) => {
        console.error("Failed to load expenses:", err);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (eventId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const total = sum(expenses);

  const handleAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const handleEdit = (e) => {
    setEditing(e);
    setFormOpen(true);
  };

  // Optimistic save: the list updates on submission and is reversed if the API rejects.
  const handleOptimistic = (payload, existing) => {
    if (existing) {
      pendingRef.current = { id: existing.id, previous: existing };
      applyList(expenses.map((e) => (e.id === existing.id ? { ...e, ...payload } : e)));
    } else {
      const temp = { ...payload, id: `temp-${Date.now()}` };
      pendingRef.current = { id: temp.id, previous: null };
      applyList([temp, ...expenses]);
    }
  };

  const handleRollback = () => {
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;
    applyList(
      pending.previous
        ? expenses.map((e) => (e.id === pending.id ? pending.previous : e))
        : expenses.filter((e) => e.id !== pending.id)
    );
  };

  const handleSaved = () => {
    pendingRef.current = null;
    load(false);
  };

  const confirmDelete = async () => {
    const id = deleteId;
    const index = expenses.findIndex((e) => e.id === id);
    const removed = expenses[index];
    setDeleteId(null);
    applyList(expenses.filter((e) => e.id !== id));
    try {
      await apiClient.entities.Expense.delete(id);
      toast({ title: "Expense deleted", description: "The record has been removed." });
      load(false);
    } catch (err) {
      const restored = [...expenses];
      restored.splice(index, 0, removed);
      applyList(restored);
      toast({
        title: "Could not delete expense",
        description: err.message || "The record has been restored.",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="mt-5">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Expenses</CardTitle>
        {canManageExpenses && (
          <Button size="sm" onClick={handleAdd} className="bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4 mr-1.5" /> Add Expense
          </Button>
        )}
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading expenses…
          </div>
        ) : expenses.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Receipt className="h-9 w-9 text-muted-foreground/40" />
            <p className="mt-3 text-sm text-muted-foreground">
              No expenses recorded for this event yet.
            </p>
          </div>
        ) : (
          <>
          <div className="space-y-3 p-4 md:hidden">
            {expenses.map((e) => (
              <RecordListCard
                key={e.id}
                title={e.particular}
                amount={e.amount}
                rows={[
                  { label: "Paid By", value: e.paid_by || "—" },
                  { label: "Date", value: formatDate(e.expense_date) },
                ]}
                canManage={canManageExpenses}
                onEdit={() => handleEdit(e)}
                onDelete={() => setDeleteId(e.id)}
              />
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-y border-border bg-muted/40 text-left text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Particular</th>
                  <th className="px-5 py-3 font-medium">Paid By</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {expenses.map((e) => (
                  <tr key={e.id} className="transition-colors hover:bg-muted/40">
                    <td className="px-5 py-3 font-medium text-foreground">{e.particular}</td>
                    <td className="px-5 py-3 text-muted-foreground">{e.paid_by || "—"}</td>
                    <td className="px-5 py-3 font-medium text-foreground">{formatCurrency(e.amount)}</td>
                    <td className="px-5 py-3 text-muted-foreground">{formatDate(e.expense_date)}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {canManageExpenses ? (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(e)}
                              className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
                            >
                              <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteId(e.id)}
                              className="h-8 px-2 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">View only</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}

        {!loading && expenses.length > 0 && (
          <div className="flex items-center justify-between border-t border-border bg-muted/40 px-5 py-4">
            <span className="text-sm font-semibold text-foreground">Total Expenses</span>
            <span className="numeric text-base font-semibold text-rose-600 dark:text-rose-400">
              {formatCurrency(total)}
            </span>
          </div>
        )}
      </CardContent>

      {canManageExpenses && (
        <ExpenseFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          expense={editing}
          eventId={eventId}
          onSaved={handleSaved}
          onOptimistic={handleOptimistic}
          onRollback={handleRollback}
        />
      )}

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this expense?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The expense will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}