import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiClient } from "@/api/client";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import BalanceAmount from "@/components/BalanceAmount";
import PullToRefresh from "@/components/PullToRefresh";
import EventWiseTable from "@/components/reports/EventWiseTable";
import EventStatement from "@/components/reports/EventStatement";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { ArrowDownCircle, ArrowUpCircle, CalendarDays, Loader2, Scale } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import { summarise } from "@/lib/finance";

const defaultFilters = { eventId: "all", startDate: "", endDate: "" };

export default function Reports() {
  const [events, setEvents] = useState([]);
  const [contributions, setContributions] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState(defaultFilters);
  const [applied, setApplied] = useState(defaultFilters);
  const [statementEventId, setStatementEventId] = useState("");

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
        console.error("Failed to load reports:", err);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (applied.eventId !== "all" && e.id !== applied.eventId) return false;
      if (applied.startDate && e.event_date < applied.startDate) return false;
      if (applied.endDate && e.event_date > applied.endDate) return false;
      return true;
    });
  }, [events, applied]);

  // The same shared calculation used by the Dashboard and the PDF statements.
  // An unfiltered "All Events" report covers every transaction, so it always
  // matches the Dashboard; a narrowed report covers only its scope.
  const unfiltered = applied.eventId === "all" && !applied.startDate && !applied.endDate;

  const { byEvent, unassigned, totals } = useMemo(
    () =>
      summarise({
        events,
        contributions,
        expenses,
        eventIds: unfiltered ? null : filteredEvents.map((e) => e.id),
        startDate: applied.startDate,
        endDate: applied.endDate,
      }),
    [events, contributions, expenses, filteredEvents, applied, unfiltered]
  );

  const rows = useMemo(
    () =>
      filteredEvents.map((e) => ({
        ...e,
        ...(byEvent[e.id] || { contributions: 0, expenses: 0, balance: 0 }),
      })),
    [filteredEvents, byEvent]
  );

  const overallBalance = totals.balance;

  // Keep the statement's selected event valid for the current filter.
  useEffect(() => {
    if (rows.length === 0) {
      setStatementEventId("");
    } else if (!rows.some((r) => r.id === statementEventId)) {
      setStatementEventId(rows[0].id);
    }
  }, [rows, statementEventId]);

  const statementEvent = rows.find((r) => r.id === statementEventId);

  return (
    <AppLayout>
      <PullToRefresh onRefresh={() => load(false)}>
        <PageHeader
          eyebrow="Financial reporting"
          title="Reports"
          description="Event-wise and consolidated statements, calculated from the saved contribution and expense records."
          actions={
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs font-medium text-muted-foreground">
              <CalendarDays className="h-3.5 w-3.5 text-primary" />
              {unfiltered ? "All events · all dates" : "Filtered period"}
            </span>
          }
        />

        <div className="surface mb-5 p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="report-event">Event</Label>
              <ResponsiveSelect
                id="report-event"
                value={filters.eventId}
                onValueChange={(v) => setFilters((f) => ({ ...f, eventId: v }))}
                placeholder="All Events"
                title="Select Event"
                options={[
                  { value: "all", label: "All Events" },
                  ...events.map((e) => ({ value: e.id, label: e.event_name })),
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="report-start">Start Date</Label>
              <Input
                id="report-start"
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="report-end">End Date</Label>
              <Input
                id="report-end"
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
              />
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={() => setApplied(filters)} className="flex-1 sm:flex-none">
                Generate Report
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setFilters(defaultFilters);
                  setApplied(defaultFilters);
                }}
                className="text-muted-foreground"
              >
                Reset
              </Button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading report…
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                icon={CalendarDays}
                label="Total Events"
                value={rows.length}
                hint="In the selected period"
                tone="saffron"
              />
              <StatCard
                icon={ArrowUpCircle}
                label="Total Contributions"
                value={
                  <span className="text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(totals.contributions)}
                  </span>
                }
                hint="Sum of contribution records"
                tone="green"
              />
              <StatCard
                icon={ArrowDownCircle}
                label="Total Expenses"
                value={
                  <span className="text-rose-600 dark:text-rose-400">
                    {formatCurrency(totals.expenses)}
                  </span>
                }
                hint="Sum of expense records"
                tone="red"
              />
              <StatCard
                icon={Scale}
                label="Overall Balance"
                value={<BalanceAmount amount={overallBalance} />}
                hint={overallBalance >= 0 ? "Funds available" : "Deficit"}
                tone={overallBalance >= 0 ? "green" : "red"}
              />
            </div>

            <div className="mt-6">
              <EventWiseTable rows={rows} unassigned={unassigned} totals={totals} />
            </div>

            {statementEvent && (
              <>
                <div className="mt-7 max-w-sm space-y-1.5">
                  <Label htmlFor="statement-event">Event Financial Statement</Label>
                  <ResponsiveSelect
                    id="statement-event"
                    value={statementEventId}
                    onValueChange={setStatementEventId}
                    placeholder="Select an event"
                    title="Select Event"
                    options={rows.map((r) => ({ value: r.id, label: r.event_name }))}
                  />
                </div>

                <EventStatement
                  event={statementEvent}
                  contributions={contributions.filter((c) => c.event_id === statementEvent.id)}
                  expenses={expenses.filter((e) => e.event_id === statementEvent.id)}
                />
              </>
            )}
          </>
        )}
      </PullToRefresh>
    </AppLayout>
  );
}