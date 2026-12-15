import { LayoutDashboard, CalendarDays, HandCoins, Receipt, FileText, Users } from "lucide-react";

// Single source of navigation for the sidebar and the mobile tab bar.
// The mobile tab bar shows these five only.
export const navItems = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "Events", path: "/events", icon: CalendarDays },
  { label: "Contributions", path: "/contributions", icon: HandCoins },
  { label: "Expenses", path: "/expenses", icon: Receipt },
  { label: "Reports", path: "/reports", icon: FileText },
];

// Shown in the sidebar drawer to admins only.
export const adminNavItems = [{ label: "Users", path: "/users", icon: Users }];