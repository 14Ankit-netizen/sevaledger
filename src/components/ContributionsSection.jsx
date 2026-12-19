import React, { useEffect, useRef, useState } from "react";
import { apiClient } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, Loader2, HandCoins } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import ContributionFormDialog from "@/components/ContributionFormDialog";
import RecordListCard from "@/components/RecordListCard";
import { useToast } from "@/components/ui/use-toast";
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

export default function ContributionsSection({ eventId, onTotalChange }) {
  const [contributions, setContributions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const pendingRef = useRef(null);
  const { toast } = useToast();
  const { canManageContributions } = usePermissions();

  const sum = (list) => list.reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // Single place where the collection and the total reported to the parent are updated.
  const applyList = (next) => {
    setContributions(next);
    onTotalChange?.(sum(next));
  };

  const load = (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    apiClient.entities.Contribution
      .filter({ event_id: eventId }, "-contribution_date", 500)
      .then(applyList)
      .catch((err) => {
        console.error("Failed to load contributions:", err);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (eventId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const total = sum(contributions);

  const handleAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const handleEdit = (c) => {
    setEditing(c);
    setFormOpen(true);
  };

  // Optimistic save: the list updates on submission and is reversed if the API rejects.
  const handleOptimistic = (payload, existing) => {
    if (existing) {
      pendingRef.current = { id: existing.id, previous: existing };
      applyList(contributions.map((c) => (c.id === existing.id ? { ...c, ...payload } : c)));
    } else {
      const temp = { ...payload, id: `temp-${Date.now()}` };
      pendingRef.current = { id: temp.id, previous: null };
      applyList([temp, ...contributions]);
    }
  };

  const handleRollback = () => {
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;
    applyList(
      pending.previous
        ? contributions.map((c) => (c.id === pending.id ? pending.previous : c))
        : contributions.filter((c) => c.id !== pending.id)
    );
  };

  const handleSaved = () => {
    pendingRef.current = null;
    load(false);
  };

  const confirmDelete = async () => {
    const id = deleteId;
    const index = contributions.findIndex((c) => c.id === id);
    const removed = contributions[index];
    setDeleteId(null);
    applyList(contributions.filter((c) => c.id !== id));
    try {
      await apiClient.entities.Contribution.delete(id);
      toast({ title: "Contribution deleted", description: "The record has been removed." });
      load(false);
    } catch (err) {
      const restored = [...contributions];
      restored.splice(index, 0, removed);
      applyList(restored);
      toast({
        title: "Could not delete contribution",
        description: err.message || "The record has been restored.",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="mt-5">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Contributions</CardTitle>
        <Button size="sm" onClick={handleAdd} className="bg-primary hover:bg-primary/90">
          <Plus className="h-4 w-4 mr-1.5" /> Add Contribution
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading contributions…
          </div>
        ) : contributions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <HandCoins className="h-9 w-9 text-muted-foreground/40" />
            <p className="mt-3 text-sm text-muted-foreground">
              No contributions recorded for this event yet.
            </p>
          </div>
        ) : (
          <>
          <div className="space-y-3 p-4 md:hidden">
            {contributions.map((c) => (
              <RecordListCard
                key={c.id}
                title={c.contributor_name}
                amount={c.amount}
                rows={[
                  { label: "Payment Method", value: c.payment_method },
                  { label: "Date", value: formatDate(c.contribution_date) },
                  { label: "Remarks", value: c.remarks || "—" },
                ]}
                canManage={canManageContributions}
                onEdit={() => handleEdit(c)}
                onDelete={() => setDeleteId(c.id)}
              />
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-y border-border bg-muted/40 text-left text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Contributor Name</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Remarks</th>
                  <th className="px-5 py-3 font-medium">Payment Method</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {contributions.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-muted/40">
                    <td className="px-5 py-3 font-medium text-foreground">{c.contributor_name}</td>
                    <td className="px-5 py-3 font-medium text-foreground">{formatCurrency(c.amount)}</td>
                    <td className="px-5 py-3 text-muted-foreground max-w-[220px] truncate">{c.remarks || "—"}</td>
                    <td className="px-5 py-3">
                      <Badge variant="outline" className="border-primary/30 text-primary font-normal">
                        {c.payment_method}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">{formatDate(c.contribution_date)}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {canManageContributions ? (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(c)}
                              className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
                            >
                              <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteId(c.id)}
                              className="h-8 px-2 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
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
          </>
        )}

        {!loading && contributions.length > 0 && (
          <div className="flex items-center justify-between border-t border-border bg-muted/40 px-5 py-4">
            <span className="text-sm font-semibold text-foreground">Total Contributions</span>
            <span className="numeric text-base font-semibold text-emerald-700 dark:text-emerald-400">
              {formatCurrency(total)}
            </span>
          </div>
        )}
      </CardContent>

      <ContributionFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        contribution={editing}
        eventId={eventId}
        onSaved={handleSaved}
        onOptimistic={handleOptimistic}
        onRollback={handleRollback}
      />

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this contribution?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The contribution will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}