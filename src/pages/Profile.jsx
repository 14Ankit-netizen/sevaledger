import React, { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/api/client";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import ProfileSummaryCard from "@/components/profile/ProfileSummaryCard";
import AccountSettingsCard from "@/components/profile/AccountSettingsCard";
import DeleteAccountCard from "@/components/profile/DeleteAccountCard";
import EditProfileDialog from "@/components/profile/EditProfileDialog";
import ChangePasswordDialog from "@/components/profile/ChangePasswordDialog";
import DeleteAccountDialog from "@/components/profile/DeleteAccountDialog";
import { useAuth } from "@/lib/AuthContext";
import { Loader2 } from "lucide-react";

// The signed-in member's own profile. It only ever reads the session's user, so
// no other member's details can be reached through this page.
export default function Profile() {
  const { user } = useAuth();
  const [editOpen, setEditOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [request, setRequest] = useState(null);

  const loadRequest = useCallback(() => {
    if (!user) return;
    apiClient.entities.DeletionRequest.filter({ status: "Pending" })
      .then((rows) => setRequest(rows.find((row) => row.created_by_id === user.id) || null))
      .catch(() => setRequest(null));
  }, [user]);

  useEffect(() => {
    loadRequest();
  }, [loadRequest]);

  const handleLogout = async () => {
    await apiClient.auth.logout();
    window.location.href = "/login";
  };

  if (!user) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading your profile…
        </div>
      </AppLayout>
    );
  }

  const isAdmin = user.role === "admin";

  return (
    <AppLayout>
      <PageHeader
        eyebrow="Your account"
        title="Profile"
        description="Your details and account settings. Only you can see and change this page."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <ProfileSummaryCard user={user} />
          {!isAdmin && (
            <DeleteAccountCard
              request={request}
              onOpen={() => setDeleteOpen(true)}
              onWithdrawn={() => setRequest(null)}
            />
          )}
        </div>

        <AccountSettingsCard
          isAdmin={isAdmin}
          onEdit={() => setEditOpen(true)}
          onChangePassword={() => setPasswordOpen(true)}
          onLogout={handleLogout}
        />
      </div>

      <EditProfileDialog open={editOpen} onOpenChange={setEditOpen} user={user} />
      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} user={user} />
      {!isAdmin && (
        <DeleteAccountDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          user={user}
          onRequested={loadRequest}
        />
      )}
    </AppLayout>
  );
}