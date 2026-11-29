import { MatrixRainCanvasLazy } from "@/components/elements/fx/matrix-rain-canvas-lazy";
import { ModelTicker } from "@/components/elements/fx/model-ticker";
import React from "react";
import { CodeSection } from "./code-section";
import { CtaSection } from "./cta-section";
import { FaqSection } from "./faq-section";
import { FeaturedPricingSection } from "./featured-pricing-section";
import { HeroSection } from "./hero-section";
import { IntegrationBanner } from "./integration-banner";

export const Home: React.FC = () => {
  return (
    <div className="wanmo-matrix-home relative">
      {/* Server-rendered so the matrix backdrop is in the first paint; only
          the rain itself waits for the lazy canvas chunk. */}
      <div
        aria-hidden
        className="matrix-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <MatrixRainCanvasLazy />
        <div className="matrix-veil absolute inset-0" />
      </div>
      <HeroSection />
      <ModelTicker />
      <FeaturedPricingSection
        showPillars={false}
        maxCards={6}
        maxTableRows={0}
        className="py-12 lg:py-16"
      />
      <CodeSection />
      <IntegrationBanner />
      <FaqSection />
      <CtaSection />
    </div>
  );
};
