import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiClient } from "@/api/client";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import EmptyState from "@/components/EmptyState";
import PullToRefresh from "@/components/PullToRefresh";
import ContributionFormDialog from "@/components/ContributionFormDialog";
import RecordListCard from "@/components/RecordListCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { useToast } from "@/components/ui/use-toast";
import { CalendarDays, HandCoins, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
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

export default function Contributions() {
  const [events, setEvents] = useState([]);
  const [contributions, setContributions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState(emptyFilters);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();
  const { canManageContributions } = usePermissions();

  const load = useCallback((showSpinner = true) => {
    if (showSpinner) setLoading(true);
    return Promise.all([
      apiClient.entities.Event.list("-event_date", 500),
      apiClient.entities.Contribution.list("-contribution_date", 2000),
    ])
      .then(([evs, contribs]) => {
        setEvents(evs);
        setContributions(contribs);
      })
      .catch((err) => {
        console.error("Failed to load contributions:", err);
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
    return contributions.filter((c) => {
      if (filters.eventId !== "all" && c.event_id !== filters.eventId) return false;
      if (filters.startDate && c.contribution_date < filters.startDate) return false;
      if (filters.endDate && c.contribution_date > filters.endDate) return false;
      if (q && !(c.contributor_name || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [contributions, filters]);

  const total = filtered.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  const contributors = new Set(filtered.map((c) => (c.contributor_name || "").trim().toLowerCase())).size;
  const latest = useMemo(
    () =>
      filtered.reduce(
        (best, c) => (!best || c.contribution_date > best.contribution_date ? c : best),
        null
      ),
    [filtered]
  );

  const isFiltered =
    filters.query || filters.eventId !== "all" || filters.startDate || filters.endDate;

  const handleAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const handleEdit = (contribution) => {
    setEditing(contribution);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    setDeleting(true);
    try {
      await apiClient.entities.Contribution.delete(target.id);
      toast({ title: "Contribution deleted", description: "The record has been removed." });
      setDeleteTarget(null);
      load(false);
    } catch (err) {
      toast({
        title: "Could not delete contribution",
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
          title="Contributions"
          description="Every contribution received towards seva activities, in one place."
          actions={
            <Button onClick={handleAdd}>
              <Plus className="mr-1.5 h-4 w-4" /> Add Contribution
            </Button>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            icon={HandCoins}
            label="Total Contributions"
            value={formatCurrency(total)}
            hint={isFiltered ? "For the current filter" : "Across all events"}
            tone="green"
            loading={loading}
          />
          <StatCard
            icon={Users}
            label="Contributors"
            value={contributors}
            hint={`${filtered.length} record${filtered.length === 1 ? "" : "s"}`}
            tone="saffron"
            loading={loading}
          />
          <StatCard
            icon={CalendarDays}
            label="Latest Contribution"
            value={latest ? formatDate(latest.contribution_date) : "—"}
            hint={latest ? latest.contributor_name : "No contributions yet"}
            tone="navy"
            loading={loading}
          />
        </div>

        <div className="surface mt-5 mb-5 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="contribution-search">Search</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="contribution-search"
                  value={filters.query}
                  onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                  placeholder="Contributor name"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contribution-event">Event</Label>
              <ResponsiveSelect
                id="contribution-event"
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
              <Label htmlFor="contribution-from">From</Label>
              <Input
                id="contribution-from"
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contribution-to">To</Label>
              <Input
                id="contribution-to"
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
              icon={HandCoins}
              title={contributions.length === 0 ? "No contributions yet" : "No contributions match your filters"}
              description={
                contributions.length === 0
                  ? "Record the first contribution to start tracking seva funds."
                  : "Try a different contributor, event or date range."
              }
              action={
                contributions.length === 0 ? (
                  <Button onClick={handleAdd}>
                    <Plus className="mr-1.5 h-4 w-4" /> Add Contribution
                  </Button>
                ) : (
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
                <table className="w-full min-w-[860px] text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                      <th className="px-5 py-3 font-semibold">Contributor</th>
                      <th className="px-4 py-3 font-semibold">Event</th>
                      <th className="px-4 py-3 text-right font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Method</th>
                      <th className="px-4 py-3 font-semibold">Remarks</th>
                      <th className="px-5 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map((c) => (
                      <tr key={c.id} className="transition-colors hover:bg-muted/40">
                        <td className="max-w-[180px] truncate px-5 py-3.5 font-medium text-foreground">
                          {c.contributor_name}
                        </td>
                        <td className="max-w-[200px] truncate px-4 py-3.5 text-muted-foreground">
                          {eventName(c.event_id)}
                        </td>
                        <td className="numeric whitespace-nowrap px-4 py-3.5 text-right font-semibold text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(c.amount)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">
                          {formatDate(c.contribution_date)}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant="outline" className="border-border bg-muted/60 font-normal text-muted-foreground">
                            {c.payment_method}
                          </Badge>
                        </td>
                        <td className="max-w-[180px] truncate px-4 py-3.5 text-muted-foreground">
                          {c.remarks || "—"}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            {canManageContributions ? (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleEdit(c)}
                                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                  aria-label={`Edit contribution from ${c.contributor_name}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setDeleteTarget(c)}
                                  className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                  aria-label={`Delete contribution from ${c.contributor_name}`}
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
                <span className="text-sm font-semibold text-foreground">Total Contributions</span>
                <span className="numeric text-base font-semibold text-emerald-700 dark:text-emerald-400">
                  {formatCurrency(total)}
                </span>
              </div>
            </div>

            <div className="space-y-3 md:hidden">
              {filtered.map((c) => (
                <RecordListCard
                  key={c.id}
                  title={c.contributor_name}
                  amount={c.amount}
                  rows={[
                    { label: "Event", value: eventName(c.event_id) },
                    { label: "Date", value: formatDate(c.contribution_date) },
                    { label: "Method", value: c.payment_method },
                    { label: "Remarks", value: c.remarks || "—" },
                  ]}
                  canManage={canManageContributions}
                  onEdit={() => handleEdit(c)}
                  onDelete={() => setDeleteTarget(c)}
                />
              ))}
              <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3.5 shadow-sm">
                <span className="text-sm font-semibold text-foreground">Total</span>
                <span className="numeric text-base font-semibold text-emerald-700 dark:text-emerald-400">
                  {formatCurrency(total)}
                </span>
              </div>
            </div>
          </>
        )}
      </PullToRefresh>

      <ContributionFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        contribution={editing}
        events={events}
        onSaved={() => load(false)}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this contribution?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The contribution from “
              {deleteTarget?.contributor_name}” will be permanently removed.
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