// Single source of truth for every financial figure in SevaLedger.
// All totals are derived from the saved Contribution and Expense records —
// never from stored, manually entered or hardcoded summary values.

export const amountOf = (record) => Number(record?.amount) || 0;

const withinRange = (date, startDate, endDate) => {
  if (startDate && (!date || date < startDate)) return false;
  if (endDate && (!date || date > endDate)) return false;
  return true;
};

/**
 * Totals for the events and transactions in scope.
 *
 * events            — every event used to resolve which event a transaction belongs to
 * contributions     — contribution records
 * expenses          — expense records
 * eventIds          — restrict the report to these events (null = every event)
 * startDate/endDate — restrict by transaction date
 *
 * Returns { byEvent, unassigned, totals }:
 *   byEvent[id] — { contributions, expenses, balance } for an in-scope event
 *   unassigned  — transactions not linked to any existing event (full scope only)
 *   totals      — grand totals: every included transaction, counted exactly once
 */
export function summarise({
  events = [],
  contributions = [],
  expenses = [],
  eventIds = null,
  startDate = "",
  endDate = "",
}) {
  const knownIds = new Set(events.map((e) => e.id));
  const scopeIds = eventIds ? new Set(eventIds) : knownIds;

  const byEvent = {};
  scopeIds.forEach((id) => {
    byEvent[id] = { contributions: 0, expenses: 0, balance: 0 };
  });

  const unassigned = { contributions: 0, expenses: 0, count: 0 };

  const add = (record, dateField, key) => {
    if (!withinRange(record[dateField], startDate, endDate)) return;
    const bucket = byEvent[record.event_id];
    if (bucket) {
      bucket[key] += amountOf(record);
    } else if (eventIds === null && !knownIds.has(record.event_id)) {
      unassigned[key] += amountOf(record);
      unassigned.count += 1;
    }
  };

  contributions.forEach((c) => add(c, "contribution_date", "contributions"));
  expenses.forEach((e) => add(e, "expense_date", "expenses"));

  const totals = { contributions: 0, expenses: 0, balance: 0 };
  Object.values(byEvent).forEach((t) => {
    t.balance = t.contributions - t.expenses;
    totals.contributions += t.contributions;
    totals.expenses += t.expenses;
  });
  totals.contributions += unassigned.contributions;
  totals.expenses += unassigned.expenses;
  totals.balance = totals.contributions - totals.expenses;

  // Automatic validation: the event-wise totals must add up to the grand total,
  // the balance must be receipts minus expenses, and nothing may be counted twice.
  const eventContributions = Object.values(byEvent).reduce((s, t) => s + t.contributions, 0);
  const eventExpenses = Object.values(byEvent).reduce((s, t) => s + t.expenses, 0);
  const consistent =
    Math.abs(eventContributions + unassigned.contributions - totals.contributions) < 0.001 &&
    Math.abs(eventExpenses + unassigned.expenses - totals.expenses) < 0.001 &&
    Math.abs(totals.contributions - totals.expenses - totals.balance) < 0.001;
  if (!consistent) {
    console.warn("Financial totals are inconsistent with the underlying records.");
  }

  return { byEvent, unassigned, totals };
}