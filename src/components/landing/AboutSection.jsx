import React from "react";
import { NotebookPen, Calculator, FileSearch } from "lucide-react";
import Reveal from "@/components/landing/Reveal";
import { Image } from "@/components/ui/image";

const ABOUT_IMAGE =
  "https://media.base44.com/images/public/6abbd7cbc234ee7bdfe2b3c2/7b428865c_generated_image.png";

const points = [
  { icon: NotebookPen, label: "Organised records" },
  { icon: Calculator, label: "Accurate totals" },
  { icon: FileSearch, label: "Easy review" },
];

export default function AboutSection() {
  return (
    <section id="about" className="scroll-mt-16 border-y border-border bg-card">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-16 md:grid-cols-2 md:px-8 md:py-24">
        <Reveal>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
            About SevaLedger
          </p>
          <h2 className="mt-3 font-heading text-[26px] font-semibold leading-tight tracking-tight text-foreground sm:text-[34px]">
            Making Community Fund Management Simpler
          </h2>
          <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground">
            Community organisations often maintain event contributions and expenses using manual
            spreadsheets and records. This process can be time-consuming and may lead to errors or
            difficulties in retrieving information.
          </p>
          <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
            SevaLedger was developed to simplify this process through a centralised digital platform
            that helps organisations record, organise, monitor and review event-related financial
            information.
          </p>

          <ul className="mt-7 flex flex-wrap gap-2">
            {points.map((point) => {
              const Icon = point.icon;
              return (
                <li
                  key={point.label}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground"
                >
                  <Icon className="h-3.5 w-3.5 text-primary" />
                  {point.label}
                </li>
              );
            })}
          </ul>
        </Reveal>

        <Reveal delay={0.1} className="order-first md:order-last">
          <div className="overflow-hidden rounded-3xl border border-border bg-background shadow-sm">
            <Image
              src={ABOUT_IMAGE}
              alt="A community organiser's desk with a simple contribution ledger"
              className="h-[280px] w-full object-cover sm:h-[360px]"
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
}