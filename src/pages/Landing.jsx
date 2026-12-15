import React from "react";
import LandingNav from "@/components/landing/LandingNav";
import Hero from "@/components/landing/Hero";
import AboutSection from "@/components/landing/AboutSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import TransparencySection from "@/components/landing/TransparencySection";
import CtaSection from "@/components/landing/CtaSection";
import LandingFooter from "@/components/landing/LandingFooter";

// Public homepage — visible to visitors who are not signed in.
// It carries no dashboard link and no financial data.
export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <LandingNav />
      <main>
        <Hero />
        <AboutSection />
        <FeaturesSection />
        <TransparencySection />
        <CtaSection />
      </main>
      <LandingFooter />
    </div>
  );
}