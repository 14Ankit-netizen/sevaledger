import React from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import ProfileAvatar from "@/components/profile/ProfileAvatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

// Signed-in member menu in the top-right corner: the way into their own Profile.
export default function UserMenu({ compact = false }) {
  const { user } = useAuth();
  if (!user) return null;

  const name = user.display_name || user.full_name || user.email;

  const handleLogout = async () => {
    await base44.auth.logout();
    window.location.href = "/login";
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className={cn(
            "flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 text-left transition-colors hover:bg-muted",
            compact ? "pr-1" : "pr-2"
          )}
        >
          <ProfileAvatar name={name} avatarUri={user.avatar_uri} className="h-8 w-8 text-xs" />
          {!compact && (
            <>
              <span className="hidden min-w-0 sm:block">
                <span className="block max-w-[140px] truncate text-sm font-medium leading-tight text-foreground">
                  {name}
                </span>
                <span className="block text-[11px] leading-tight text-muted-foreground">
                  {user.role === "admin" ? "Admin" : "Normal User"}
                </span>
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-medium text-foreground">{name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/profile" className="cursor-pointer">
            <UserRound className="mr-2 h-4 w-4" />
            Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={handleLogout}
          className="cursor-pointer text-rose-600 focus:text-rose-600"
        >
          <LogOut className="mr-2 h-4 w-4" />
          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}