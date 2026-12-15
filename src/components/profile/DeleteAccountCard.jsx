import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Clock, Loader2, Trash2 } from "lucide-react";
import { formatDate } from "@/lib/format";

// Shown to Normal Users only: the deletion request, or the pending request they
// can still withdraw.
export default function DeleteAccountCard({ request, onOpen, onWithdrawn }) {
  const [cancelling, setCancelling] = useState(false);

  if (request) {
    const withdraw = async () => {
      setCancelling(true);
      try {
        await base44.entities.DeletionRequest.delete(request.id);
        onWithdrawn?.();
      } finally {
        setCancelling(false);
      }
    };

    return (
      <Card className="border-amber-500/40">
        <CardContent className="p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Clock className="h-4 w-4 text-amber-600" />
            Deletion requested
          </p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Requested on {formatDate(request.created_date)}. An Admin will remove your login account.
            Your contributions and financial history stay untouched.
          </p>
          <Button variant="outline" size="sm" className="mt-3" onClick={withdraw} disabled={cancelling}>
            {cancelling && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            Withdraw request
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-destructive/30">
      <CardContent className="p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Trash2 className="h-4 w-4 text-rose-600" />
          Delete my account
        </p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Request removal of your SevaLedger login account. Your contributions, expenses and the
          organisation's financial records are kept.
        </p>
        <Button variant="destructive" size="sm" className="mt-3" onClick={onOpen}>
          Delete my account
        </Button>
      </CardContent>
    </Card>
  );
}