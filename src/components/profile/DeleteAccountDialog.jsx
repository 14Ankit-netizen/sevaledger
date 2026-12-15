import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertTriangle, Loader2 } from "lucide-react";
import { loginWithMfa } from "@/lib/authMfa";

const PHRASE = "DELETE MY ACCOUNT";

// Normal Users only. The request goes to the Admins; nothing in the financial
// tables is touched, and the password is verified with Base44 sign-in first.
export default function DeleteAccountDialog({ open, onOpenChange, user, onRequested }) {
  const [step, setStep] = useState(1);
  const [phrase, setPhrase] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setPhrase("");
    setPassword("");
    setError("");
    setSaving(false);
  }, [open]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (phrase.trim().toUpperCase() !== PHRASE) {
      setError(`Type ${PHRASE} exactly to continue.`);
      return;
    }
    if (!password) {
      setError("Enter your password so we can confirm it's you.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      // Re-authentication: Base44 checks the password (and any second factor).
      const verification = await loginWithMfa(user.email, password);
      if (verification?.mfa_required) {
        setError(
          "Your account uses two-factor sign-in, which this form can't complete. Sign in again from the login page, then retry."
        );
        return;
      }
      await base44.entities.DeletionRequest.create({
        member_name: user.display_name || user.full_name || "",
        member_email: user.email,
        status: "Pending",
      });
      onRequested?.();
      onOpenChange(false);
      await base44.auth.logout();
      window.location.href = "/login";
    } catch (err) {
      setError(err?.message || "Could not verify your password. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
            Delete my account
          </DialogTitle>
          <DialogDescription>
            This removes your SevaLedger login account and your profile.
          </DialogDescription>
        </DialogHeader>

        {step === 1 ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/50 p-4">
              <p className="text-sm font-medium text-foreground">What is removed</p>
              <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">
                <li>Your login account and your profile details (name, photo).</li>
                <li>You will no longer be able to sign in with this email address.</li>
              </ul>
            </div>

            <div className="rounded-lg border border-border bg-card p-4">
              <p className="text-sm font-medium text-foreground">What is kept</p>
              <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">
                <li>Every contribution you submitted — name, amount, date and remarks.</li>
                <li>All expenses and event information.</li>
                <li>Dashboard totals, event-wise balances and financial reports.</li>
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                Financial records are never deleted with an account, so the books stay complete for
                auditing and transparency.
              </p>
            </div>

            <p className="text-sm text-muted-foreground">
              Deletion is carried out by an Admin once they process your request, so you may want to
              let them know. This cannot be undone.
            </p>

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Keep my account
              </Button>
              <Button variant="destructive" onClick={() => setStep(2)}>
                Continue
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="delete-phrase">
                Type <span className="font-semibold text-foreground">{PHRASE}</span> to confirm
              </Label>
              <Input
                id="delete-phrase"
                value={phrase}
                onChange={(event) => setPhrase(event.target.value)}
                placeholder={PHRASE}
                autoComplete="off"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="delete-password">Your password</Label>
              <Input
                id="delete-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                We check your password with Base44 sign-in before sending the request.
              </p>
            </div>

            {error && (
              <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(1)}
                disabled={saving}
              >
                Back
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={saving || phrase.trim().toUpperCase() !== PHRASE || !password}
              >
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Request account deletion
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}