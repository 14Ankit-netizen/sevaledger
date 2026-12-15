import React from "react";
import { CalendarDays, HandCoins, Receipt, FileText } from "lucide-react";
import Reveal from "@/components/landing/Reveal";

const features = [
  {
    icon: CalendarDays,
    title: "Event Management",
    points: [
      "Organise community events.",
      "Maintain event names, dates and descriptions.",
      "Access event-wise financial information.",
    ],
  },
  {
    icon: HandCoins,
    title: "Contribution Tracking",
    points: [
      "Record contributor names and contribution amounts.",
      "Maintain contribution dates and event associations.",
      "View contribution records transparently.",
    ],
  },
  {
    icon: Receipt,
    title: "Expense Management",
    points: [
      "Maintain event-related expense records.",
      "Record expense descriptions, amounts and paid-by details.",
      "Organise expenses event-wise.",
    ],
  },
  {
    icon: FileText,
    title: "Financial Reports",
    points: [
      "View contribution and expense summaries.",
      "Calculate event-wise balances automatically.",
      "Generate and download financial statements in PDF format.",
    ],
  },
];

export default function FeaturesSection() {
  return (
    <section id="features" className="scroll-mt-16">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <Reveal className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
            Features
          </p>
          <h2 className="mt-3 font-heading text-[26px] font-semibold leading-tight tracking-tight text-foreground sm:text-[34px]">
            Everything You Need in One Place
          </h2>
        </Reveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <Reveal key={feature.title} delay={index * 0.06}>
                <article className="group h-full rounded-2xl border border-border bg-card p-6 shadow-sm transition-all duration-200 ease-out hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-heading text-base font-semibold text-foreground">
                    {feature.title}
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {feature.points.map((point) => (
                      <li
                        key={point}
                        className="flex gap-2 text-sm leading-relaxed text-muted-foreground"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}