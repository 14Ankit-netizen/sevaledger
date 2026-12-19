import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient } from "@/api/client";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/EmptyState";
import BalanceAmount from "@/components/BalanceAmount";
import PullToRefresh from "@/components/PullToRefresh";
import EventFormDialog from "@/components/EventFormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { useToast } from "@/components/ui/use-toast";
import {
  ArrowUpRight,
  CalendarDays,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { summarise } from "@/lib/finance";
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

const statusClass = (status) =>
  status === "Completed"
    ? "border-border bg-muted text-muted-foreground"
    : "border-primary/30 bg-primary/5 text-primary";

export default function Events() {
  const [events, setEvents] = useState([]);
  const [contributions, setContributions] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();
  const { canManageEvents } = usePermissions();

  const load = useCallback((showSpinner = true) => {
    if (showSpinner) setLoading(true);
    return Promise.all([
      apiClient.entities.Event.list("-event_date", 500),
      apiClient.entities.Contribution.list("-contribution_date", 2000),
      apiClient.entities.Expense.list("-expense_date", 2000),
    ])
      .then(([evs, contribs, exps]) => {
        setEvents(evs);
        setContributions(contribs);
        setExpenses(exps);
      })
      .catch((err) => {
        console.error("Failed to load events:", err);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const { byEvent } = useMemo(
    () => summarise({ events, contributions, expenses }),
    [events, contributions, expenses]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events
      .filter((e) => status === "all" || e.status === status)
      .filter(
        (e) =>
          !q ||
          (e.event_name || "").toLowerCase().includes(q) ||
          (e.venue || "").toLowerCase().includes(q)
      )
      .map((e) => ({ ...e, ...(byEvent[e.id] || { contributions: 0, expenses: 0, balance: 0 }) }));
  }, [events, byEvent, query, status]);

  const handleAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const handleEdit = (event) => {
    setEditing(event);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    setDeleting(true);
    try {
      await apiClient.entities.Event.delete(target.id);
      toast({ title: "Event deleted", description: "The record has been removed." });
      setDeleteTarget(null);
      load(false);
    } catch (err) {
      toast({
        title: "Could not delete event",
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
          eyebrow="Seva activities"
          title="Events"
          description="Every seva activity, with its contributions, expenses and balance."
          actions={
            canManageEvents ? (
              <Button onClick={handleAdd}>
                <Plus className="mr-1.5 h-4 w-4" /> Add Event
              </Button>
            ) : undefined
          }
        />

        <div className="surface mb-5 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search events by name or venue"
                className="pl-9"
                aria-label="Search events"
              />
            </div>
            <div className="sm:w-48">
              <ResponsiveSelect
                value={status}
                onValueChange={setStatus}
                title="Filter by status"
                options={[
                  { value: "all", label: "All statuses" },
                  { value: "Upcoming", label: "Upcoming" },
                  { value: "Completed", label: "Completed" },
                ]}
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="surface divide-y divide-border">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4 px-5 py-4">
                <div className="space-y-2">
                  <span className="block h-3.5 w-44 animate-pulse rounded bg-muted" />
                  <span className="block h-3 w-28 animate-pulse rounded bg-muted" />
                </div>
                <span className="h-3.5 w-24 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="surface">
            <EmptyState
              icon={CalendarDays}
              title="No events yet"
              description="Add your first seva event to start recording contributions and expenses."
              action={
                canManageEvents ? (
                  <Button onClick={handleAdd}>
                    <Plus className="mr-1.5 h-4 w-4" /> Add Event
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : rows.length === 0 ? (
          <div className="surface">
            <EmptyState
              icon={Search}
              title="No events match your filters"
              description="Try a different search term or status."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setQuery("");
                    setStatus("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="surface hidden overflow-hidden md:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                      <th className="px-5 py-3 font-semibold">Event</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Venue</th>
                      <th className="px-4 py-3 text-right font-semibold">Contributions</th>
                      <th className="px-4 py-3 text-right font-semibold">Expenses</th>
                      <th className="px-4 py-3 text-right font-semibold">Balance</th>
                      <th className="px-5 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((ev) => (
                      <tr key={ev.id} className="transition-colors hover:bg-muted/40">
                        <td className="max-w-[240px] px-5 py-3.5">
                          <Link
                            to={`/events/${ev.id}`}
                            className="block truncate font-medium text-foreground transition-colors hover:text-primary"
                          >
                            {ev.event_name}
                          </Link>
                          <Badge variant="outline" className={`mt-1 ${statusClass(ev.status)}`}>
                            {ev.status}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">
                          {formatDate(ev.event_date)}
                        </td>
                        <td className="max-w-[180px] truncate px-4 py-3.5 text-muted-foreground">
                          {ev.venue || "—"}
                        </td>
                        <td className="numeric whitespace-nowrap px-4 py-3.5 text-right font-medium text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(ev.contributions)}
                        </td>
                        <td className="numeric whitespace-nowrap px-4 py-3.5 text-right font-medium text-rose-600 dark:text-rose-400">
                          {formatCurrency(ev.expenses)}
                        </td>
                        <td className="numeric whitespace-nowrap px-4 py-3.5 text-right font-semibold">
                          <BalanceAmount amount={ev.balance} />
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              asChild
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            >
                              <Link to={`/events/${ev.id}`} aria-label={`View ${ev.event_name}`}>
                                <ArrowUpRight className="h-4 w-4" />
                              </Link>
                            </Button>
                            {canManageEvents && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleEdit(ev)}
                                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                  aria-label={`Edit ${ev.event_name}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setDeleteTarget(ev)}
                                  className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                  aria-label={`Delete ${ev.event_name}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {rows.map((ev) => (
                <div key={ev.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/events/${ev.id}`}
                        className="block truncate font-medium text-foreground"
                      >
                        {ev.event_name}
                      </Link>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5" /> {formatDate(ev.event_date)}
                        </span>
                        {ev.venue && (
                          <span className="inline-flex min-w-0 items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{ev.venue}</span>
                          </span>
                        )}
                      </p>
                    </div>
                    <Badge variant="outline" className={`shrink-0 ${statusClass(ev.status)}`}>
                      {ev.status}
                    </Badge>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-3 text-right">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        In
                      </p>
                      <p className="numeric text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(ev.contributions)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        Out
                      </p>
                      <p className="numeric text-sm font-semibold text-rose-600 dark:text-rose-400">
                        {formatCurrency(ev.expenses)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        Balance
                      </p>
                      <BalanceAmount amount={ev.balance} className="text-sm font-semibold" />
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <Button asChild variant="outline" size="sm" className="flex-1">
                      <Link to={`/events/${ev.id}`}>
                        <ArrowUpRight className="mr-1.5 h-4 w-4" /> View
                      </Link>
                    </Button>
                    {canManageEvents && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(ev)}
                          className="flex-1"
                        >
                          <Pencil className="mr-1.5 h-4 w-4" /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(ev)}
                          className="h-9 w-9 shrink-0 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          aria-label={`Delete ${ev.event_name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </PullToRefresh>

      {canManageEvents && (
        <EventFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          event={editing}
          onSaved={() => load(false)}
        />
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this event?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. “{deleteTarget?.event_name}” will be permanently removed.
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