import { Hero } from "@/components/homepage/hero";
import {
  LandingCta,
  LandingFeatures,
  LandingFooter,
  LandingHeader,
  LandingHowItWorks,
  
} from "@/components/landing";
import { LandingPricing } from "@/components/landing/LandingPricing";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <LandingHeader />
      <main className="flex-1">
        <Hero />
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-8">
          <LandingFeatures />
          <LandingHowItWorks />
          <LandingPricing />
          <div className="py-16">
            <LandingCta />
          </div>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}