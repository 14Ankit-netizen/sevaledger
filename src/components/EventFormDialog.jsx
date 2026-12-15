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
  event_name: "",
  event_date: "",
  venue: "",
  description: "",
  status: "Upcoming",
};

export default function EventFormDialog({
  open,
  onOpenChange,
  event,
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
      setForm(event ? { ...event } : empty);
      setError("");
    }
  }, [open, event]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.event_name || !form.event_date || !form.venue) {
      setError("Please fill in event name, date and venue.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        event_name: form.event_name,
        event_date: form.event_date,
        venue: form.venue,
        description: form.description || "",
        status: form.status,
      };
      // Apply the change to the list right away; the parent reverses it if the API rejects.
      onOptimistic?.(payload, event);
      if (event) {
        await apiClient.entities.Event.update(event.id, payload);
      } else {
        await apiClient.entities.Event.create(payload);
      }
      toast({
        title: event ? "Event updated" : "Event added",
        description: event ? "Your changes have been saved." : "The new event has been saved.",
      });
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      onRollback?.();
      setError(err.message || "Could not save event.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+1.5rem)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{event ? "Edit Event" : "Add Event"}</DialogTitle>
        </DialogHeader>

        {error && (
          <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="event_name">Event Name</Label>
            <Input
              id="event_name"
              value={form.event_name}
              onChange={(e) => set("event_name", e.target.value)}
              placeholder="e.g. Narayana Seva"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="event_date">Event Date</Label>
            <Input
              id="event_date"
              type="date"
              value={form.event_date ? String(form.event_date).slice(0, 10) : ""}
              onChange={(e) => set("event_date", e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="venue">Venue</Label>
            <Input
              id="venue"
              value={form.venue || ""}
              onChange={(e) => set("venue", e.target.value)}
              placeholder="e.g. Gubbalala Bhajana Mandali"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={form.description || ""}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Brief details about the event"
              rows={3}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <ResponsiveSelect
              id="status"
              value={form.status}
              onValueChange={(v) => set("status", v)}
              title="Select Status"
              options={[
                { value: "Upcoming", label: "Upcoming" },
                { value: "Completed", label: "Completed" },
              ]}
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
              ) : event ? "Save Changes" : "Add Event"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}