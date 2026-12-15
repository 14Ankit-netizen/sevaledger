import React, { useEffect, useState } from "react";
import { apiClient } from "@/api/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

const empty = {
  event_id: "",
  particular: "",
  amount: "",
  paid_by: "",
  expense_date: "",
};

export default function ExpenseFormDialog({
  open,
  onOpenChange,
  expense,
  eventId,
  events = [],
  onSaved,
  onOptimistic,
  onRollback,
}) {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setForm(expense ? { ...expense } : { ...empty, event_id: eventId || "" });
      setError("");
    }
  }, [open, expense, eventId]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const targetEvent = form.event_id || eventId;
    if (!targetEvent) {
      setError("Please select the event this expense belongs to.");
      return;
    }
    if (!form.particular || !form.amount || !form.expense_date) {
      setError("Please fill in particular, amount and date.");
      return;
    }
    if (!form.paid_by || !String(form.paid_by).trim()) {
      setError("Please enter who paid for this expense.");
      return;
    }
    setSaving(true);
    const payload = {
      event_id: targetEvent,
      particular: form.particular,
      amount: Number(form.amount) || 0,
      paid_by: String(form.paid_by).trim(),
      expense_date: form.expense_date,
    };
    // Apply the change to the list right away; the parent reverses it if the API rejects.
    onOptimistic?.(payload, expense);
    try {
      if (expense) {
        await apiClient.entities.Expense.update(expense.id, payload);
      } else {
        await apiClient.entities.Expense.create(payload);
      }
      toast({
        title: expense ? "Expense updated" : "Expense added",
        description: expense ? "Your changes have been saved." : "The expense has been saved.",
      });
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      onRollback?.();
      setError(err.message || "Could not save expense.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+1.5rem)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{expense ? "Edit Expense" : "Add Expense"}</DialogTitle>
        </DialogHeader>

        {error && (
          <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {events.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="event_id">Event</Label>
              <ResponsiveSelect
                id="event_id"
                value={form.event_id || ""}
                onValueChange={(v) => set("event_id", v)}
                placeholder="Select an event"
                title="Select Event"
                options={events.map((e) => ({ value: e.id, label: e.event_name }))}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="particular">Particular</Label>
            <Input
              id="particular"
              value={form.particular}
              onChange={(e) => set("particular", e.target.value)}
              placeholder="e.g. Food, Decorations, Transportation"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                type="number"
                min="0"
                value={form.amount}
                onChange={(e) => set("amount", e.target.value)}
                placeholder="0"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="expense_date">Date</Label>
              <Input
                id="expense_date"
                type="date"
                value={form.expense_date ? String(form.expense_date).slice(0, 10) : ""}
                onChange={(e) => set("expense_date", e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="paid_by">Paid By</Label>
            <Input
              id="paid_by"
              value={form.paid_by || ""}
              onChange={(e) => set("paid_by", e.target.value)}
              placeholder="Name of person who paid"
              required
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="bg-primary hover:bg-primary/90">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> Saving…
                </>
              ) : expense ? "Save Changes" : "Add Expense"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}