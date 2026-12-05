import { Hero } from "@/components/homepage/hero";
import {
  LandingCta,
  LandingFaq,
  LandingFeatures,
  LandingFooter,
  LandingHeader,
  LandingHowItWorks,
  LandingPricing,
  LandingStats,
  LandingTestimonials,
} from "@/components/landing";

export default function LandingPage() {
  return (
    <div id="top" className="flex min-h-screen flex-col">
      <LandingHeader />
      <main className="flex-1">
        <Hero />
        <LandingStats />
        <LandingFeatures />
        <LandingHowItWorks />
        <LandingTestimonials />
        <LandingPricing />
        <LandingFaq />
        <LandingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
