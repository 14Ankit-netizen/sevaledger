import React from "react";
import { Link } from "react-router-dom";
import Reveal from "@/components/landing/Reveal";
import { Button } from "@/components/ui/button";

// Both buttons lead to the existing authentication routes — never the dashboard.
export default function CtaSection() {
  return (
    <section className="bg-background">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-20">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-12 text-center shadow-xl shadow-primary/20 md:px-16 md:py-16">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-white/10"
            />

            <div className="relative">
              <h2 className="mx-auto max-w-2xl font-heading text-[26px] font-semibold leading-tight tracking-tight text-primary-foreground sm:text-[34px]">
                Be Part of a More Organised Community
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-primary-foreground/85">
                Get started with SevaLedger and make community financial management simpler, clearer
                and more organised.
              </p>

              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="w-full border-transparent bg-card font-medium text-foreground hover:bg-card/90 hover:text-foreground sm:w-auto"
                >
                  <Link to="/register">Get Started</Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  className="w-full bg-foreground font-medium text-background hover:bg-foreground/90 sm:w-auto"
                >
                  <Link to="/login">Login</Link>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}