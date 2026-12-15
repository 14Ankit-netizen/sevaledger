import React from "react";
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

// Confirmation before a member's access level is changed.
export default function UserRoleDialog({ member, nextRole, open, onOpenChange, onConfirm, saving }) {
  const promoting = nextRole === "admin";

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{promoting ? "Give admin access?" : "Remove admin access?"}</AlertDialogTitle>
          <AlertDialogDescription>
            {promoting
              ? `${member?.email} will be able to add, edit and delete events, contributions and expenses.`
              : `${member?.email} will keep full viewing access and will be able to submit contributions, but will no longer be able to manage records.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} disabled={saving}>
            {saving ? "Saving…" : promoting ? "Make admin" : "Make normal user"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}