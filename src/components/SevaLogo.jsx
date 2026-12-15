import React from "react";
import { cn } from "@/lib/utils";

// A simple geometric seva mark — a saffron sun, calm and unmistakably organisational.
export default function SevaLogo({ className }) {
  return (
    <div
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary shadow-sm",
        className
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-[22px] w-[22px] text-primary-foreground">
        <circle cx="12" cy="12" r="3.1" fill="currentColor" />
        <path
          d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.85 1.85M16.65 16.65l1.85 1.85M18.5 5.5l-1.85 1.85M7.35 16.65L5.5 18.5"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}