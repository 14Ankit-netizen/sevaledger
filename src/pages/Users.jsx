import React, { useEffect, useState } from "react";
import { apiClient } from "@/api/client";
import { Loader2, ShieldCheck, UserRound } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import AccessDenied from "@/components/AccessDenied";
import UserRoleDialog from "@/components/users/UserRoleDialog";
import DeletionRequestsCard from "@/components/users/DeletionRequestsCard";
import usePermissions from "@/hooks/use-permissions";
import { useAuth } from "@/lib/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

const formatJoinDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

// Admin-only. Viewing and changing roles is enforced by the platform: only an
// admin may list or update other members' accounts.
export default function Users() {
  const { isAdmin } = usePermissions();
  const { user } = useAuth();
  const { toast } = useToast();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [requests, setRequests] = useState([]);
  const [deletingId, setDeletingId] = useState(null);
  const [denied, setDenied] = useState(false);

  const load = () => {
    setLoading(true);
    return Promise.all([
      apiClient.entities.User.list(),
      apiClient.entities.DeletionRequest.filter({ status: "Pending" }),
    ])
      .then(([list, pending]) => {
        const sorted = [...list].sort((a, b) => {
          if (a.role !== b.role) return a.role === "admin" ? -1 : 1;
          return (a.email || "").localeCompare(b.email || "");
        });
        setMembers(sorted);
        setRequests(
          [...pending].sort((a, b) => (b.created_date || "").localeCompare(a.created_date || ""))
        );
      })
      .catch((err) => {
        // A backend refusal (for example the role changed mid-session) is a
        // permission problem, not a lost session — never a sign-in redirect.
        if (err?.status === 403) setDenied(true);
        else {
          toast({
            title: "Could not load members",
            description: err?.message || "Please try again.",
            variant: "destructive",
          });
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin]);

  // The role gate sits here rather than relying on a hidden nav link: a Normal
  // User opening /users directly sees an explanation, not a sign-in screen.
  if (!isAdmin || denied) {
    return (
      <AppLayout>
        <PageHeader
          eyebrow="Administration"
          title="Users"
          description="Members of your organisation and the access level each one holds."
        />
        <AccessDenied feature="User management" />
      </AppLayout>
    );
  }

  const adminCount = members.filter((member) => member.role === "admin").length;

  const changeRole = async () => {
    if (!target) return;
    setSaving(true);
    try {
      const nextRole = target.role === "admin" ? "user" : "admin";
      // Role changes are enforced server-side: only an Admin caller is allowed,
      // never a member changing their own access level.
      await apiClient.functions.invoke("manageUsers", {
        action: "set_role",
        user_id: target.id,
        role: nextRole,
      });
      setMembers((current) =>
        current.map((member) =>
          member.id === target.id ? { ...member, role: nextRole } : member
        )
      );
      toast({
        title: "Access updated",
        description: `${target.email} is now ${nextRole === "admin" ? "an Admin" : "a Normal User"}.`,
      });
      setTarget(null);
      // A member who removed their own admin access loses this page immediately.
      if (target.id === user?.id) {
        window.location.href = "/dashboard";
      }
    } catch (err) {
      toast({
        title: "Could not change access",
        description:
          err?.response?.data?.error ||
          err.message ||
          "Could not change access.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  // Removes only the login account. Contributions, expenses and events are never
  // touched, so the financial history stays complete.
  const removeAccount = async (request) => {
    const member = members.find((entry) => entry.id === request.created_by_id);
    if (request.created_by_id === user?.id || member?.role === "admin") {
      toast({
        title: "Not allowed",
        description: "Admin accounts are protected and can't be removed here.",
        variant: "destructive",
      });
      return;
    }
    setDeletingId(request.id);
    try {
      await apiClient.functions.invoke("manageUsers", {
        action: "delete_user",
        user_id: request.created_by_id,
      });
      await apiClient.entities.DeletionRequest.update(request.id, { status: "Completed" });
      setRequests((current) => current.filter((entry) => entry.id !== request.id));
      setMembers((current) => current.filter((entry) => entry.id !== request.created_by_id));
      toast({
        title: "Account removed",
        description: "Their contributions, expenses and events were kept.",
      });
    } catch (err) {
      toast({
        title: "Could not remove the account",
        description:
          err?.response?.data?.error ||
          err?.message ||
          "Could not remove the account. No financial records were changed.",
        variant: "destructive",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <AppLayout>
      <PageHeader
        eyebrow="Administration"
        title="Users"
        description="Members of your organisation and the access level each one holds."
      />

      <div className="mt-5 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        New registrations always start as <span className="font-medium text-foreground">Normal User</span>.
        Normal Users can view all financial information and submit contributions; only Admins can add,
        edit or delete records.
      </div>

      <Card className="mt-5 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading members…
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {members.map((member) => {
              const isLastAdmin = member.role === "admin" && adminCount <= 1;
              return (
                <li
                  key={member.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        member.role === "admin"
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {member.role === "admin" ? (
                        <ShieldCheck className="h-4 w-4" />
                      ) : (
                        <UserRound className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {member.display_name || member.full_name || member.email}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {member.role === "admin" ? "Admin" : "Normal User"} · Joined{" "}
                        {formatJoinDate(member.created_date)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:shrink-0">
                    {isLastAdmin && (
                      <span className="text-[11px] text-muted-foreground">Last admin</span>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isLastAdmin}
                      onClick={() => setTarget(member)}
                      title={
                        isLastAdmin
                          ? "At least one Admin must remain"
                          : member.role === "admin"
                            ? "Remove admin access"
                            : "Give admin access"
                      }
                    >
                      {member.role === "admin" ? "Make normal user" : "Make admin"}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <DeletionRequestsCard requests={requests} onDelete={removeAccount} busyId={deletingId} />

      <UserRoleDialog
        member={target}
        nextRole={target?.role === "admin" ? "user" : "admin"}
        open={Boolean(target)}
        onOpenChange={(open) => !open && setTarget(null)}
        onConfirm={changeRole}
        saving={saving}
      />
    </AppLayout>
  );
}