import React from "react";
import { ShieldCheck, HandCoins, Receipt, Calculator, FileText, Lock } from "lucide-react";
import Reveal from "@/components/landing/Reveal";

const pillars = [
  {
    icon: ShieldCheck,
    title: "Organised financial records",
    description: "Every contribution and expense stays attached to its event.",
  },
  {
    icon: HandCoins,
    title: "Clear contribution tracking",
    description: "Contributor names, amounts, dates and payment methods in one place.",
  },
  {
    icon: Receipt,
    title: "Accurate expense records",
    description: "Each payment is recorded with its particular, amount and paid-by details.",
  },
  {
    icon: Calculator,
    title: "Automatic balance calculations",
    description: "Totals and balances are worked out from the recorded entries.",
  },
  {
    icon: FileText,
    title: "Accessible financial reports",
    description: "Event-wise and consolidated statements, ready to review or download.",
  },
];

export default function TransparencySection() {
  return (
    <section id="transparency" className="scroll-mt-16 bg-foreground text-background">
      <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-[1fr_1fr]">
        <Reveal>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
            Transparency
          </p>
          <h2 className="mt-3 font-heading text-[26px] font-semibold leading-tight tracking-tight text-background sm:text-[34px]">
            Transparency Builds Trust
          </h2>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-background/70">
            SevaLedger promotes transparent community financial management by maintaining organised
            records of contributions and expenses. It allows authorised members to view financial
            information clearly, understand event-wise balances and access financial reports
            whenever required.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-background/15 px-3 py-1.5 text-xs text-background/70">
            <Lock className="h-3.5 w-3.5" />
            Open only to authorised members of the organisation
          </p>
        </Reveal>

        <div className="space-y-3">
          {pillars.map((pillar, index) => {
            const Icon = pillar.icon;
            return (
              <Reveal key={pillar.title} delay={index * 0.05}>
                <div className="flex gap-4 rounded-2xl border border-background/10 bg-background/[0.06] p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-heading text-[14px] font-semibold text-background">
                      {pillar.title}
                    </h3>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-background/70">
                      {pillar.description}
                    </p>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}