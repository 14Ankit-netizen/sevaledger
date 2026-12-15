import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiClient } from "@/api/client";
import AppLayout from "@/components/AppLayout";
import StatCard from "@/components/StatCard";
import BalanceAmount from "@/components/BalanceAmount";
import ContributionsSection from "@/components/ContributionsSection";
import ExpensesSection from "@/components/ExpensesSection";
import EventFormDialog from "@/components/EventFormDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  CalendarDays,
  MapPin,
  Pencil,
  Scale,
  Loader2,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import usePermissions from "@/hooks/use-permissions";

export default function EventDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [contributionsTotal, setContributionsTotal] = useState(0);
  const [expensesTotal, setExpensesTotal] = useState(0);
  const { canManageEvents } = usePermissions();

  const load = () => {
    setLoading(true);
    apiClient.entities.Event
      .get(id)
      .then(setEvent)
      .catch(() => setEvent(null))
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  const balance = contributionsTotal - expensesTotal;

  return (
    <AppLayout>
      <button
        type="button"
        onClick={() => navigate("/events")}
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Events
      </button>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading event…
        </div>
      ) : !event ? (
        <div className="surface px-6 py-16 text-center text-sm text-muted-foreground">
          Event not found.
        </div>
      ) : (
        <>
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                Event overview
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">
                  {event.event_name}
                </h1>
                <Badge
                  variant="outline"
                  className={
                    event.status === "Completed"
                      ? "border-border bg-muted text-muted-foreground"
                      : "border-primary/30 bg-primary/5 text-primary"
                  }
                >
                  {event.status}
                </Badge>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4" /> {formatDate(event.event_date)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" /> {event.venue || "—"}
                </span>
              </div>
            </div>
            {canManageEvents && (
              <Button variant="outline" onClick={() => setFormOpen(true)} className="shrink-0">
                <Pencil className="mr-1.5 h-4 w-4" /> Edit Event
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              icon={ArrowUpCircle}
              label="Total Contributions"
              value={
                <span className="text-emerald-700 dark:text-emerald-400">
                  {formatCurrency(contributionsTotal)}
                </span>
              }
              hint="From contribution records"
              tone="green"
            />
            <StatCard
              icon={ArrowDownCircle}
              label="Total Expenses"
              value={
                <span className="text-rose-600 dark:text-rose-400">
                  {formatCurrency(expensesTotal)}
                </span>
              }
              hint="From expense records"
              tone="red"
            />
            <StatCard
              icon={Scale}
              label="Net Balance"
              value={<BalanceAmount amount={balance} />}
              hint={balance >= 0 ? "Surplus for this event" : "Deficit for this event"}
              tone={balance >= 0 ? "green" : "red"}
            />
          </div>

          {event.description && (
            <div className="surface mt-5 p-5">
              <h2 className="font-heading text-[15px] font-semibold text-foreground">Description</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                {event.description}
              </p>
            </div>
          )}

          <ContributionsSection eventId={id} onTotalChange={setContributionsTotal} />

          <ExpensesSection eventId={id} onTotalChange={setExpensesTotal} />

          {canManageEvents && (
            <EventFormDialog
              open={formOpen}
              onOpenChange={setFormOpen}
              event={event}
              onSaved={load}
            />
          )}
        </>
      )}
    </AppLayout>
  );
}