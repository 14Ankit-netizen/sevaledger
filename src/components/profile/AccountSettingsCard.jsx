import React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KeyRound, LogOut, Pencil } from "lucide-react";

const Row = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
    </div>
    <div className="sm:shrink-0 sm:pl-3">{action}</div>
  </div>
);

export default function AccountSettingsCard({ onEdit, onChangePassword, onLogout, isAdmin }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-5 pb-3">
        <CardTitle className="text-base">Account settings</CardTitle>
      </CardHeader>
      <CardContent className="divide-y divide-border p-0">
        <Row
          icon={Pencil}
          title="Edit profile"
          description="Change the name and photo shown on your profile."
          action={
            <Button variant="outline" size="sm" onClick={onEdit}>
              Edit profile
            </Button>
          }
        />
        <Row
          icon={KeyRound}
          title="Change password"
          description="Confirmed with your current password."
          action={
            <Button variant="outline" size="sm" onClick={onChangePassword}>
              Change password
            </Button>
          }
        />
        <Row
          icon={LogOut}
          title="Logout"
          description="Sign out of SevaLedger on this device."
          action={
            <Button variant="outline" size="sm" onClick={onLogout}>
              Logout
            </Button>
          }
        />
      </CardContent>
      {isAdmin && (
        <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
          Admin accounts can't delete their own account from here.
        </p>
      )}
    </Card>
  );
}