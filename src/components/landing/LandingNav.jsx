import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import SevaLogo from "@/components/SevaLogo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";

const links = [
  { label: "Home", href: "#home" },
  { label: "About", href: "#about" },
  { label: "Features", href: "#features" },
];

// Public navigation only — never a dashboard link.
export default function LandingNav() {
  const [open, setOpen] = useState(false);
  const { isAuthenticated } = useAuth();

  // A member who is already signed in gets their dashboard instead of being
  // sent back through sign-in.
  const accountActions = isAuthenticated ? (
    <Button asChild className="w-full md:w-auto">
      <Link to="/dashboard">Go to Dashboard</Link>
    </Button>
  ) : (
    <>
      <Button asChild variant="ghost" className="w-full md:w-auto">
        <Link to="/login">Login</Link>
      </Button>
      <Button asChild className="w-full md:w-auto">
        <Link to="/register">Sign Up</Link>
      </Button>
    </>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 md:px-8">
        <a href="#home" className="flex items-center gap-2.5" aria-label="SevaLedger — back to top">
          <SevaLogo className="h-9 w-9 rounded-lg" />
          <span className="leading-tight">
            <span className="block font-heading text-[17px] font-semibold tracking-tight text-foreground">
              SevaLedger
            </span>
            <span className="block text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Community finance
            </span>
          </span>
        </a>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">{accountActions}</div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-border bg-card px-5 py-4 md:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">{accountActions}</div>
        </div>
      )}
    </header>
  );
}