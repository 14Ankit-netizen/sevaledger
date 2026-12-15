import React from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CalendarDays, ShieldCheck, UserRound } from "lucide-react";
import ProfileAvatar from "@/components/profile/ProfileAvatar";
import { formatDate } from "@/lib/format";

export default function ProfileSummaryCard({ user }) {
  const isAdmin = user.role === "admin";
  const name = user.display_name || user.full_name || user.email;

  return (
    <Card>
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <ProfileAvatar name={name} avatarUri={user.avatar_uri} className="h-16 w-16 text-xl" />
          <div className="min-w-0">
            <h2 className="truncate font-heading text-lg font-semibold text-foreground">{name}</h2>
            <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            <Badge variant={isAdmin ? "default" : "secondary"} className="mt-2">
              {isAdmin ? (
                <ShieldCheck className="mr-1 h-3 w-3" />
              ) : (
                <UserRound className="mr-1 h-3 w-3" />
              )}
              {isAdmin ? "Admin" : "Normal User"}
            </Badge>
          </div>
        </div>

        <dl className="mt-5 space-y-3 border-t border-border pt-4 text-sm">
          <div className="flex items-start justify-between gap-4">
            <dt className="text-muted-foreground">Full name on account</dt>
            <dd className="text-right font-medium text-foreground">{user.full_name || "—"}</dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="text-muted-foreground">Email address</dt>
            <dd className="break-all text-right font-medium text-foreground">{user.email}</dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <CalendarDays className="h-4 w-4" />
              Account created
            </dt>
            <dd className="text-right font-medium text-foreground">
              {formatDate(user.created_date)}
            </dd>
          </div>
        </dl>

        <p className="mt-4 text-xs text-muted-foreground">
          Your email address and role are managed by an administrator and can't be changed here.
        </p>
      </CardContent>
    </Card>
  );
}