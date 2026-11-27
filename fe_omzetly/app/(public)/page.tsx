import { Hero } from "@/components/homepage/hero";
import {
  LandingCta,
  LandingFeatures,
  LandingFooter,
  LandingHeader,
  LandingHowItWorks,
} from "@/components/landing";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <LandingHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-8">
        <div className="py-10 sm:py-14">
          <Hero />
        </div>
        <LandingFeatures />
        <LandingHowItWorks />
        <div className="py-16">
          <LandingCta />
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
