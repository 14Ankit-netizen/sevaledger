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
import { Textarea } from "@/components/ui/textarea";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

const empty = {
  event_id: "",
  contributor_name: "",
  amount: "",
  remarks: "",
  payment_method: "Cash",
  contribution_date: "",
};

export default function ContributionFormDialog({
  open,
  onOpenChange,
  contribution,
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
      setForm(contribution ? { ...contribution } : { ...empty, event_id: eventId || "" });
      setError("");
    }
  }, [open, contribution, eventId]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const targetEvent = form.event_id || eventId;
    if (!targetEvent) {
      setError("Please select the event this contribution belongs to.");
      return;
    }
    if (!form.contributor_name || !form.amount || !form.contribution_date) {
      setError("Please fill in contributor name, amount and date.");
      return;
    }
    setSaving(true);
    const payload = {
      event_id: targetEvent,
      contributor_name: form.contributor_name,
      amount: Number(form.amount) || 0,
      remarks: form.remarks || "",
      payment_method: form.payment_method,
      contribution_date: form.contribution_date,
    };
    // Apply the change to the list right away; the parent reverses it if the API rejects.
    onOptimistic?.(payload, contribution);
    try {
      if (contribution) {
        await apiClient.entities.Contribution.update(contribution.id, payload);
      } else {
        await apiClient.entities.Contribution.create(payload);
      }
      toast({
        title: contribution ? "Contribution updated" : "Contribution added",
        description: contribution
          ? "Your changes have been saved."
          : "The contribution has been saved.",
      });
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      onRollback?.();
      setError(err.message || "Could not save contribution.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+1.5rem)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{contribution ? "Edit Contribution" : "Add Contribution"}</DialogTitle>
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
            <Label htmlFor="contributor_name">Contributor Name</Label>
            <Input
              id="contributor_name"
              value={form.contributor_name}
              onChange={(e) => set("contributor_name", e.target.value)}
              placeholder="e.g. Ramesh Kumar"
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
              <Label htmlFor="contribution_date">Date</Label>
              <Input
                id="contribution_date"
                type="date"
                value={form.contribution_date ? String(form.contribution_date).slice(0, 10) : ""}
                onChange={(e) => set("contribution_date", e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payment_method">Payment Method</Label>
            <ResponsiveSelect
              id="payment_method"
              value={form.payment_method}
              onValueChange={(v) => set("payment_method", v)}
              title="Select Payment Method"
              options={[
                { value: "Cash", label: "Cash" },
                { value: "Bank Transfer", label: "Bank Transfer" },
                { value: "UPI", label: "UPI" },
                { value: "Other", label: "Other" },
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="remarks">Remarks</Label>
            <Textarea
              id="remarks"
              value={form.remarks || ""}
              onChange={(e) => set("remarks", e.target.value)}
              placeholder="Optional note"
              rows={2}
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
              ) : contribution ? "Save Changes" : "Add Contribution"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}