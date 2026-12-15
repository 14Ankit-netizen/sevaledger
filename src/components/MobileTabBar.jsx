import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { navItems } from "@/lib/nav-items";

// Remembers the deepest route visited under each tab (e.g. /events/:id) so
// re-tapping a tab returns there instead of resetting. Module scope keeps it
// alive across the layout remounts that happen on every navigation.
const lastRouteByTab = {};

export default function MobileTabBar() {
  const location = useLocation();

  const isActive = (path) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  useEffect(() => {
    const active = navItems.find((item) =>
      item.path === "/" ? location.pathname === "/" : location.pathname.startsWith(item.path)
    );
    if (active) lastRouteByTab[active.path] = location.pathname + location.search;
  }, [location.pathname, location.search]);

  const targetFor = (path) => lastRouteByTab[path] || path;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="flex items-stretch">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);
          return (
            <Link
              key={item.path}
              to={targetFor(item.path)}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium transition-colors ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <span
                className={`absolute top-0 h-[2px] w-8 rounded-b-full bg-primary transition-opacity ${
                  active ? "opacity-100" : "opacity-0"
                }`}
              />
              <Icon className={`h-5 w-5 ${active ? "text-primary" : "text-muted-foreground"}`} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}