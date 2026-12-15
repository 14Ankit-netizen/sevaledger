import { useAuth } from "@/lib/AuthContext";

// What the signed-in user may do, derived from their real backend role.
// This only shapes the interface: the entity row-level security rules are the
// actual enforcement, so a user cannot gain access by hiding or forcing a button.
export default function usePermissions() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  return {
    isAdmin,
    canManageEvents: isAdmin,
    canManageExpenses: isAdmin,
    canManageContributions: isAdmin,
    canSubmitContribution: Boolean(user),
  };
}