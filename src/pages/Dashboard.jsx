import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient } from "@/api/client";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import EmptyState from "@/components/EmptyState";
import BalanceAmount from "@/components/BalanceAmount";
import PullToRefresh from "@/components/PullToRefresh";
import FinanceChart from "@/components/dashboard/FinanceChart";
import RecentActivity from "@/components/dashboard/RecentActivity";
import EventFormDialog from "@/components/EventFormDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CalendarDays,
  HandCoins,
  MapPin,
  Plus,
  Scale,
} from "lucide-react";
import { summarise } from "@/lib/finance";
import { formatCurrency, formatDate } from "@/lib/format";
import { useAuth } from "@/lib/AuthContext";
import usePermissions from "@/hooks/use-permissions";

function getDashboardName(user) {
  const name = (user?.display_name || user?.full_name || "").trim();
  if (name) return name;
  const email = String(user?.email || "").trim();
  const emailPrefix = email.split("@")[0].trim();
  return emailPrefix || "User";
}

const greetingFor = (hour) => {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

const longDate = (date) =>
  date.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export default function Dashboard() {
  const [events, setEvents] = useState([]);
  const [contributions, setContributions] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const { user } = useAuth();
  const { isAdmin, canManageEvents } = usePermissions();
  const dashboardName = getDashboardName(user);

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
        console.error("Failed to load dashboard data:", err);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // One shared calculation drives every financial figure on this page.
  const { byEvent, totals } = useMemo(
    () => summarise({ events, contributions, expenses }),
    [events, contributions, expenses]
  );

  const totalsFor = (id) => byEvent[id] || { contributions: 0, expenses: 0, balance: 0 };
  const upcoming = events.filter((e) => e.status === "Upcoming").length;
  const completed = events.filter((e) => e.status === "Completed").length;

  const recentEvents = useMemo(
    () =>
      [...events]
        .sort((a, b) => new Date(b.event_date) - new Date(a.event_date))
        .slice(0, 5),
    [events]
  );

  const chartRows = useMemo(
    () =>
      [...events]
        .sort((a, b) => new Date(a.event_date) - new Date(b.event_date))
        .slice(-6)
        .map((e) => ({
          name: e.event_name,
          contributions: totalsFor(e.id).contributions,
          expenses: totalsFor(e.id).expenses,
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events, byEvent]
  );

  const eventNameById = useMemo(() => {
    const map = {};
    events.forEach((e) => {
      map[e.id] = e.event_name;
    });
    return map;
  }, [events]);

  // Recent activity is built from the newest saved records — never invented.
  const activity = useMemo(() => {
    const items = [
      ...contributions.map((c) => ({
        id: `c-${c.id}`,
        type: "contribution",
        title: c.contributor_name,
        subtitle: `Contribution · ${eventNameById[c.event_id] || "No event"}`,
        amount: c.amount,
        date: c.contribution_date,
        created: c.created_date,
      })),
      ...expenses.map((e) => ({
        id: `x-${e.id}`,
        type: "expense",
        title: e.particular,
        subtitle: `Expense · ${eventNameById[e.event_id] || "No event"}`,
        amount: e.amount,
        date: e.expense_date,
        created: e.created_date,
      })),
    ];
    return items
      .filter((item) => item.created)
      .sort((a, b) => new Date(b.created) - new Date(a.created))
      .slice(0, 6);
  }, [contributions, expenses, eventNameById]);

  const tone = totals.balance >= 0 ? "green" : "red";

  return (
    <AppLayout>
      <PullToRefresh onRefresh={() => load(false)}>
        <PageHeader
          eyebrow={greetingFor(new Date().getHours())}
          title={`Welcome back, ${dashboardName}`}
          titleClassName="truncate"
          description={
            isAdmin
              ? "A clear view of your events, contributions and community funds, with full management controls."
              : "A clear view of your events, contributions and community funds."
          }
          actions={
            <>
              <span className="hidden items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs font-medium text-muted-foreground sm:inline-flex">
                <CalendarDays className="h-3.5 w-3.5 text-primary" />
                {longDate(new Date())}
              </span>
              {canManageEvents && (
                <Button onClick={() => setFormOpen(true)}>
                  <Plus className="mr-1.5 h-4 w-4" /> Create Event
                </Button>
              )}
            </>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={ArrowUpCircle}
            label="Total Contributions"
            value={<span className="text-emerald-700 dark:text-emerald-400">{formatCurrency(totals.contributions)}</span>}
            hint={`${contributions.length} contribution${contributions.length === 1 ? "" : "s"} recorded`}
            tone="green"
            loading={loading}
          />
          <StatCard
            icon={ArrowDownCircle}
            label="Total Expenses"
            value={<span className="text-rose-600 dark:text-rose-400">{formatCurrency(totals.expenses)}</span>}
            hint={`${expenses.length} expense${expenses.length === 1 ? "" : "s"} recorded`}
            tone="red"
            loading={loading}
          />
          <StatCard
            icon={Scale}
            label="Overall Balance"
            value={<BalanceAmount amount={totals.balance} />}
            hint={totals.balance >= 0 ? "Available seva funds" : "Expenses exceed contributions"}
            tone={tone}
            loading={loading}
          />
          <StatCard
            icon={CalendarDays}
            label="Total Events"
            value={events.length}
            hint={`${upcoming} upcoming · ${completed} completed`}
            tone="saffron"
            loading={loading}
          />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
          <section className="surface lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border px-5 py-4">
              <div>
                <h2 className="font-heading text-[15px] font-semibold text-foreground">
                  Contributions vs Expenses
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Event-wise financial comparison from saved records
                </p>
              </div>
              <Link
                to="/reports"
                className="text-xs font-semibold text-primary transition-colors hover:text-primary/80"
              >
                View reports
              </Link>
            </div>
            <div className="px-3 py-4 sm:px-4">
              {loading ? (
                <div className="h-[290px] animate-pulse rounded-lg bg-muted/60" />
              ) : events.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="No financial activity yet"
                  description="Once you add an event with contributions and expenses, the comparison appears here."
                  action={
                    canManageEvents ? (
                      <Button onClick={() => setFormOpen(true)}>
                        <Plus className="mr-1.5 h-4 w-4" /> Create Event
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <FinanceChart data={chartRows} />
              )}
            </div>
          </section>

          <section className="surface flex flex-col">
            <div className="border-b border-border px-5 py-4">
              <h2 className="font-heading text-[15px] font-semibold text-foreground">Recent Activity</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Latest contributions and expenses</p>
            </div>
            {loading ? (
              <div className="space-y-3 p-5">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="h-8 w-8 animate-pulse rounded-full bg-muted" />
                    <span className="h-3 flex-1 animate-pulse rounded bg-muted" />
                  </div>
                ))}
              </div>
            ) : activity.length === 0 ? (
              <EmptyState
                icon={HandCoins}
                title="Nothing recorded yet"
                description="Contributions and expenses will appear here as you add them."
                className="py-10"
              />
            ) : (
              <RecentActivity items={activity} />
            )}
          </section>
        </div>

        <section className="surface mt-5">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 className="font-heading text-[15px] font-semibold text-foreground">Recent Events</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Your latest seva activities</p>
            </div>
            <Link
              to="/events"
              className="text-xs font-semibold text-primary transition-colors hover:text-primary/80"
            >
              View all
            </Link>
          </div>

          {loading ? (
            <div className="divide-y divide-border">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="space-y-2">
                    <span className="block h-3.5 w-40 animate-pulse rounded bg-muted" />
                    <span className="block h-3 w-28 animate-pulse rounded bg-muted" />
                  </div>
                  <span className="h-3.5 w-20 animate-pulse rounded bg-muted" />
                </div>
              ))}
            </div>
          ) : recentEvents.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No events yet"
              description="Add your first seva event to see its summary here."
              action={
                canManageEvents ? (
                  <Button onClick={() => setFormOpen(true)}>
                    <Plus className="mr-1.5 h-4 w-4" /> Create Event
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="divide-y divide-border">
              {recentEvents.map((e) => {
                const t = totalsFor(e.id);
                return (
                  <Link
                    key={e.id}
                    to={`/events/${e.id}`}
                    className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-medium text-foreground">{e.event_name}</p>
                        <Badge
                          variant="outline"
                          className={
                            e.status === "Completed"
                              ? "shrink-0 border-border bg-muted text-muted-foreground"
                              : "shrink-0 border-primary/30 bg-primary/5 text-primary"
                          }
                        >
                          {e.status}
                        </Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5" /> {formatDate(e.event_date)}
                        </span>
                        {e.venue && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5" /> {e.venue}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-right sm:flex sm:shrink-0 sm:items-center sm:gap-7">
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          Contributions
                        </p>
                        <p className="numeric text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(t.contributions)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          Expenses
                        </p>
                        <p className="numeric text-sm font-semibold text-rose-600 dark:text-rose-400">
                          {formatCurrency(t.expenses)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          Balance
                        </p>
                        <BalanceAmount amount={t.balance} className="text-sm font-semibold" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </PullToRefresh>

      {canManageEvents && (
        <EventFormDialog open={formOpen} onOpenChange={setFormOpen} onSaved={() => load(false)} />
      )}
    </AppLayout>
  );
}