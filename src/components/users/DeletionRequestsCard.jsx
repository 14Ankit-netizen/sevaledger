import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { Loader2, Trash2 } from "lucide-react";
import { formatDate } from "@/lib/format";

// Admin view of Normal Users who asked for their login account to be removed.
export default function DeletionRequestsCard({ requests, onDelete, busyId }) {
  const [target, setTarget] = useState(null);

  if (!requests.length) return null;

  return (
    <Card className="mt-5 overflow-hidden border-destructive/30">
      <div className="border-b border-border bg-destructive/5 px-4 py-3">
        <p className="text-sm font-semibold text-foreground">Deletion requests</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          Normal Users asking for their login account to be removed. Financial records are never
          deleted with an account.
        </p>
      </div>

      <ul className="divide-y divide-border">
        {requests.map((request) => (
          <li
            key={request.id}
            className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {request.member_name || request.member_email}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {request.member_email} · Requested {formatDate(request.created_date)}
              </p>
            </div>
            <Button
              variant="destructive"
              size="sm"
              className="sm:shrink-0"
              disabled={busyId === request.id}
              onClick={() => setTarget(request)}
            >
              {busyId === request.id ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="mr-1.5 h-4 w-4" />
              )}
              Delete account
            </Button>
          </li>
        ))}
      </ul>

      <AlertDialog open={Boolean(target)} onOpenChange={(open) => !open && setTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this login account?</AlertDialogTitle>
            <AlertDialogDescription>
              {target?.member_email} will no longer be able to sign in. Their contributions, expenses
              and events stay exactly as they are, so the books and reports remain complete.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                onDelete(target);
                setTarget(null);
              }}
            >
              Delete account
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}