import React from "react";
import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

// Shown to a signed-in member who lacks the role a feature requires. It is a
// permission message, never a sign-in redirect: their session is perfectly valid,
// so they keep their menu and get a safe way back to their own dashboard.
export default function AccessDenied({ feature = "this feature" }) {
  return (
    <Card className="mt-2 overflow-hidden">
      <EmptyState
        icon={ShieldAlert}
        title="You do not have permission to access this feature"
        description={`${feature} is available to Admins only. Your account has Normal User access, which lets you view events, contributions, expenses and reports, and add your own contributions.`}
        action={
          <div className="flex flex-col items-center gap-2 sm:flex-row">
            <Button asChild>
              <Link to="/dashboard">Back to Dashboard</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/profile">My Profile</Link>
            </Button>
          </div>
        }
      />
    </Card>
  );
}