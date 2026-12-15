import React from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, HandCoins, Receipt, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Image } from "@/components/ui/image";
import { useAuth } from "@/lib/AuthContext";

const HERO_IMAGE =
  "https://media.base44.com/images/public/6abbd7cbc234ee7bdfe2b3c2/201cac187_generated_image.png";

const summaryRows = [
  { icon: HandCoins, label: "Contributions", detail: "Contributor, amount and date" },
  { icon: Receipt, label: "Expenses", detail: "Every payment recorded" },
  { icon: Wallet, label: "Balance", detail: "Worked out automatically" },
];

export default function Hero() {
  const reduce = useReducedMotion();
  const { isAuthenticated } = useAuth();
  const enter = (delay) =>
    reduce
      ? { initial: false, animate: { opacity: 1, y: 0 } }
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <section id="home" className="relative scroll-mt-16 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-40 h-[420px] w-[420px] rounded-full bg-primary/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-24 h-[360px] w-[360px] rounded-full bg-accent blur-3xl"
      />

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-5 pb-16 pt-14 md:grid-cols-2 md:gap-12 md:px-8 md:pb-24 md:pt-20">
        <div>
          <motion.p
            {...enter(0)}
            className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary"
          >
            For community organisations
          </motion.p>

          <motion.h1
            {...enter(0.06)}
            className="mt-5 font-heading text-[34px] font-semibold leading-[1.1] tracking-tight text-foreground sm:text-[44px] lg:text-[52px]"
          >
            Every Contribution Matters.
            <br />
            Every Record Counts.
          </motion.h1>

          <motion.p
            {...enter(0.12)}
            className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted-foreground sm:text-base"
          >
            SevaLedger is a simple digital platform designed to help community organisations manage
            events, contributions and expenses in one organised place. It brings greater
            transparency, accuracy and convenience to community financial management.
          </motion.p>

          <motion.div {...enter(0.18)} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="w-full font-medium sm:w-auto">
              <Link to={isAuthenticated ? "/dashboard" : "/login"}>
                {isAuthenticated ? "Go to Dashboard" : "Get Started"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="w-full font-medium sm:w-auto">
              <a href="#about">Learn More</a>
            </Button>
          </motion.div>

          <motion.p {...enter(0.24)} className="mt-6 text-xs text-muted-foreground">
            Access for authorised members of your organisation.
          </motion.p>
        </div>

        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="relative"
        >
          <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl shadow-foreground/5">
            <Image
              src={HERO_IMAGE}
              alt="Community volunteers preparing a seva event together"
              className="h-[300px] w-full object-cover sm:h-[380px] lg:h-[430px]"
            />
          </div>

          <div className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-lg sm:absolute sm:-bottom-8 sm:-left-4 sm:mt-0 sm:w-72">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold text-foreground">Event summary</p>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                Sample
              </span>
            </div>
            <ul className="space-y-2.5">
              {summaryRows.map((row) => {
                const Icon = row.icon;
                return (
                  <li key={row.label} className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium leading-tight text-foreground">
                        {row.label}
                      </span>
                      <span className="block text-[11px] leading-tight text-muted-foreground">
                        {row.detail}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </motion.div>
      </div>
    </section>
  );
}