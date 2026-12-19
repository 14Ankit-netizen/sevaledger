import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiClient } from "@/api/client";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import EmptyState from "@/components/EmptyState";
import PullToRefresh from "@/components/PullToRefresh";
import ExpenseFormDialog from "@/components/ExpenseFormDialog";
import RecordListCard from "@/components/RecordListCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { useToast } from "@/components/ui/use-toast";
import { CalendarDays, Pencil, Plus, Receipt, Search, Trash2, UserRound } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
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

const emptyFilters = { query: "", eventId: "all", startDate: "", endDate: "" };

export default function Expenses() {
  const [events, setEvents] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState(emptyFilters);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();
  const { canManageExpenses } = usePermissions();

  const load = useCallback((showSpinner = true) => {
    if (showSpinner) setLoading(true);
    return Promise.all([
      apiClient.entities.Event.list("-event_date", 500),
      apiClient.entities.Expense.list("-expense_date", 2000),
    ])
      .then(([evs, exps]) => {
        setEvents(evs);
        setExpenses(exps);
      })
      .catch((err) => {
        console.error("Failed to load expenses:", err);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const eventName = useCallback(
    (id) => events.find((e) => e.id === id)?.event_name || "No event",
    [events]
  );

  const filtered = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return expenses.filter((e) => {
      if (filters.eventId !== "all" && e.event_id !== filters.eventId) return false;
      if (filters.startDate && e.expense_date < filters.startDate) return false;
      if (filters.endDate && e.expense_date > filters.endDate) return false;
      if (q) {
        const haystack = `${e.particular || ""} ${e.paid_by || ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [expenses, filters]);

  const total = filtered.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const payers = new Set(filtered.map((e) => (e.paid_by || "").trim().toLowerCase()).filter(Boolean)).size;
  const latest = useMemo(
    () => filtered.reduce((best, e) => (!best || e.expense_date > best.expense_date ? e : best), null),
    [filtered]
  );

  const isFiltered =
    filters.query || filters.eventId !== "all" || filters.startDate || filters.endDate;

  const handleAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const handleEdit = (expense) => {
    setEditing(expense);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    setDeleting(true);
    try {
      await apiClient.entities.Expense.delete(target.id);
      toast({ title: "Expense deleted", description: "The record has been removed." });
      setDeleteTarget(null);
      load(false);
    } catch (err) {
      toast({
        title: "Could not delete expense",
        description: err.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout>
      <PullToRefresh onRefresh={() => load(false)}>
        <PageHeader
          eyebrow="Finance"
          title="Expenses"
          description="Every rupee spent on seva activities, with who paid for it."
          actions={
            canManageExpenses ? (
              <Button onClick={handleAdd}>
                <Plus className="mr-1.5 h-4 w-4" /> Add Expense
              </Button>
            ) : undefined
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            icon={Receipt}
            label="Total Expenses"
            value={<span className="text-rose-600 dark:text-rose-400">{formatCurrency(total)}</span>}
            hint={isFiltered ? "For the current filter" : "Across all events"}
            tone="red"
            loading={loading}
          />
          <StatCard
            icon={UserRound}
            label="Payers"
            value={payers}
            hint={`${filtered.length} expense${filtered.length === 1 ? "" : "s"} recorded`}
            tone="saffron"
            loading={loading}
          />
          <StatCard
            icon={CalendarDays}
            label="Latest Expense"
            value={latest ? formatDate(latest.expense_date) : "—"}
            hint={latest ? latest.particular : "No expenses yet"}
            tone="navy"
            loading={loading}
          />
        </div>

        <div className="surface mt-5 mb-5 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="expense-search">Search</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="expense-search"
                  value={filters.query}
                  onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                  placeholder="Particular or paid by"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="expense-event">Event</Label>
              <ResponsiveSelect
                id="expense-event"
                value={filters.eventId}
                onValueChange={(v) => setFilters((f) => ({ ...f, eventId: v }))}
                title="Filter by event"
                options={[
                  { value: "all", label: "All events" },
                  ...events.map((e) => ({ value: e.id, label: e.event_name })),
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="expense-from">From</Label>
              <Input
                id="expense-from"
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="expense-to">To</Label>
              <Input
                id="expense-to"
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
              />
            </div>
          </div>
          {isFiltered && (
            <button
              type="button"
              onClick={() => setFilters(emptyFilters)}
              className="mt-3 text-xs font-semibold text-primary transition-colors hover:text-primary/80"
            >
              Clear filters
            </button>
          )}
        </div>

        {loading ? (
          <div className="surface divide-y divide-border">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4 px-5 py-4">
                <div className="space-y-2">
                  <span className="block h-3.5 w-40 animate-pulse rounded bg-muted" />
                  <span className="block h-3 w-24 animate-pulse rounded bg-muted" />
                </div>
                <span className="h-3.5 w-20 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="surface">
            <EmptyState
              icon={Receipt}
              title={expenses.length === 0 ? "No expenses yet" : "No expenses match your filters"}
              description={
                expenses.length === 0
                  ? "Record the first expense to keep the seva accounts complete."
                  : "Try a different particular, payer, event or date range."
              }
              action={
                expenses.length === 0
                  ? canManageExpenses && (
                      <Button onClick={handleAdd}>
                        <Plus className="mr-1.5 h-4 w-4" /> Add Expense
                      </Button>
                    )
                  : (
                      <Button variant="outline" onClick={() => setFilters(emptyFilters)}>
                        Clear filters
                      </Button>
                    )
              }
            />
          </div>
        ) : (
          <>
            <div className="surface hidden overflow-hidden md:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px] text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                      <th className="px-5 py-3 font-semibold">Particular</th>
                      <th className="px-4 py-3 font-semibold">Event</th>
                      <th className="px-4 py-3 font-semibold">Paid By</th>
                      <th className="px-4 py-3 text-right font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-5 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map((e) => (
                      <tr key={e.id} className="transition-colors hover:bg-muted/40">
                        <td className="max-w-[240px] truncate px-5 py-3.5 font-medium text-foreground">
                          {e.particular}
                        </td>
                        <td className="max-w-[200px] truncate px-4 py-3.5 text-muted-foreground">
                          {eventName(e.event_id)}
                        </td>
                        <td className="max-w-[160px] truncate px-4 py-3.5 text-muted-foreground">
                          {e.paid_by || "—"}
                        </td>
                        <td className="numeric whitespace-nowrap px-4 py-3.5 text-right font-semibold text-rose-600 dark:text-rose-400">
                          {formatCurrency(e.amount)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">
                          {formatDate(e.expense_date)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            {canManageExpenses ? (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleEdit(e)}
                                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                  aria-label={`Edit ${e.particular}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setDeleteTarget(e)}
                                  className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                  aria-label={`Delete ${e.particular}`}
                                >
                                  <Trash2 className="h-4 w-4" />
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
              <div className="flex items-center justify-between border-t border-border bg-muted/40 px-5 py-3.5">
                <span className="text-sm font-semibold text-foreground">Total Expenses</span>
                <span className="numeric text-base font-semibold text-rose-600 dark:text-rose-400">
                  {formatCurrency(total)}
                </span>
              </div>
            </div>

            <div className="space-y-3 md:hidden">
              {filtered.map((e) => (
                <RecordListCard
                  key={e.id}
                  title={e.particular}
                  amount={e.amount}
                  rows={[
                    { label: "Event", value: eventName(e.event_id) },
                    { label: "Paid By", value: e.paid_by || "—" },
                    { label: "Date", value: formatDate(e.expense_date) },
                  ]}
                  canManage={canManageExpenses}
                  onEdit={() => handleEdit(e)}
                  onDelete={() => setDeleteTarget(e)}
                />
              ))}
              <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3.5 shadow-sm">
                <span className="text-sm font-semibold text-foreground">Total</span>
                <span className="numeric text-base font-semibold text-rose-600 dark:text-rose-400">
                  {formatCurrency(total)}
                </span>
              </div>
            </div>
          </>
        )}
      </PullToRefresh>

      {canManageExpenses && (
        <ExpenseFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          expense={editing}
          events={events}
          onSaved={() => load(false)}
        />
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this expense?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. “{deleteTarget?.particular}” will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}