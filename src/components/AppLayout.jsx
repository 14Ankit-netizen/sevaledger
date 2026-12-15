import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { LogOut, Menu, X, ChevronsLeft, ChevronsRight } from "lucide-react";
import MobileTabBar from "@/components/MobileTabBar";
import PageTransition from "@/components/PageTransition";
import UserMenu from "@/components/UserMenu";
import SevaLogo from "@/components/SevaLogo";
import { navItems, adminNavItems } from "@/lib/nav-items";
import { cn } from "@/lib/utils";
import usePermissions from "@/hooks/use-permissions";

const COLLAPSE_KEY = "sevaledger:sidebar-collapsed";

// Scroll positions per route. Module scope keeps them alive across the layout
// remounts that happen on every navigation.
const scrollMemory = {};

// Remembers where a route was scrolled to and restores it when the user returns
// to that route (e.g. switching bottom tabs). The restore retries briefly while
// the page's data loads and its content grows taller.
function useTabScrollMemory(routeKey) {
  useEffect(() => {
    const remember = () => {
      scrollMemory[routeKey] = window.scrollY;
    };
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [routeKey]);

  useEffect(() => {
    const target = scrollMemory[routeKey] || 0;
    let attempts = 0;
    let timer;
    const restore = () => {
      window.scrollTo(0, target);
      if (window.scrollY < target - 1 && attempts < 6) {
        attempts += 1;
        timer = window.setTimeout(restore, 120);
      }
    };
    restore();
    return () => window.clearTimeout(timer);
  }, [routeKey]);
}

export default function AppLayout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAdmin } = usePermissions();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });

  useTabScrollMemory(location.pathname + location.search);

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      const next = !value;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* storage unavailable — the toggle still works for this session */
      }
      return next;
    });
  };

  const handleLogout = async () => {
    // A full page load after logging out guarantees no cached session survives.
    await base44.auth.logout();
    window.location.href = "/login";
  };

  const isActive = (path) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  // User management is an admin-only destination.
  const sidebarItems = isAdmin ? [...navItems, ...adminNavItems] : navItems;

  const renderSidebar = (isCollapsed) => (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex items-center gap-3 border-b border-border px-4 py-5",
          isCollapsed && "justify-center px-2"
        )}
      >
        <SevaLogo />
        {!isCollapsed && (
          <div className="min-w-0 leading-tight">
            <p className="font-heading text-[15px] font-semibold tracking-tight text-foreground">
              SevaLedger
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              Community Finance &amp; Seva Management
            </p>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4">
        {sidebarItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setOpen(false)}
              title={isCollapsed ? item.label : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-center gap-3 rounded-lg py-2.5 text-sm font-medium transition-colors duration-150",
                isCollapsed ? "justify-center px-0" : "px-3",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-primary transition-opacity duration-150",
                  active ? "opacity-100" : "opacity-0"
                )}
              />
              <Icon
                className={cn(
                  "h-[18px] w-[18px] shrink-0 transition-colors",
                  active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                )}
              />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-border p-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
        <button
          type="button"
          onClick={toggleCollapsed}
          className={cn(
            "hidden min-h-[40px] w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:flex",
            isCollapsed && "justify-center px-0"
          )}
        >
          {isCollapsed ? (
            <ChevronsRight className="h-[18px] w-[18px]" />
          ) : (
            <>
              <ChevronsLeft className="h-[18px] w-[18px]" />
              <span>Collapse menu</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className={cn(
            "flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
            isCollapsed && "justify-center px-0"
          )}
        >
          <LogOut className="h-[18px] w-[18px]" />
          {!isCollapsed && "Logout"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border bg-card transition-[width] duration-200 ease-out md:flex",
          collapsed ? "w-[76px]" : "w-64"
        )}
      >
        {renderSidebar(collapsed)}
      </aside>

      {/* Desktop top bar — the member menu sits in the top-right corner */}
      <header
        className={cn(
          "sticky top-0 z-20 hidden items-center justify-end border-b border-border bg-card/95 px-6 py-2 backdrop-blur transition-[padding] duration-200 ease-out supports-[backdrop-filter]:bg-card/80 md:flex",
          collapsed ? "pl-[calc(76px+1.5rem)]" : "pl-[calc(16rem+1.5rem)]"
        )}
      >
        <UserMenu />
      </header>

      {/* Mobile top bar */}
      <header
        className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80 md:hidden"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.625rem)", paddingBottom: "0.625rem" }}
      >
        <div className="flex items-center gap-2.5 pl-[calc(env(safe-area-inset-left)+1rem)]">
          <SevaLogo className="h-9 w-9 rounded-lg" />
          <div className="leading-tight">
            <p className="text-[15px] font-semibold tracking-tight text-foreground">SevaLedger</p>
            <p className="text-[10px] text-muted-foreground">Sri Sathya Sai Seva Organisation</p>
          </div>
        </div>
        <div className="mr-[calc(env(safe-area-inset-right)+0.5rem)] flex items-center gap-1.5">
          <UserMenu compact />
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[272px] bg-card shadow-xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebar(false)}
          </div>
        </div>
      )}

      <main
        className={cn(
          "transition-[padding] duration-200 ease-out",
          collapsed ? "md:pl-[76px]" : "md:pl-64"
        )}
      >
        <div className="mx-auto max-w-6xl pb-28 pl-[calc(env(safe-area-inset-left)+1rem)] pr-[calc(env(safe-area-inset-right)+1rem)] pt-5 md:px-8 md:py-9">
          <PageTransition>{children}</PageTransition>
        </div>
      </main>

      <MobileTabBar />
    </div>
  );
}