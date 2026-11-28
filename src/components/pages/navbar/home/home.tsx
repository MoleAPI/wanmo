import { MatrixRainCanvasLazy } from "@/components/elements/fx/matrix-rain-canvas-lazy";
import { ModelTicker } from "@/components/elements/fx/model-ticker";
import React from "react";
import { CodeSection } from "./code-section";
import { CtaSection } from "./cta-section";
import { FaqSection } from "./faq-section";
import { FeaturedPricingSection } from "./featured-pricing-section";
import { HeroSection } from "./hero-section";
import { IntegrationBanner } from "./integration-banner";
import { TrustArchitectureSection } from "./trust-architecture-section";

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
      {/* Screen 1: Hero + Routing Terminal Preview + 5-Item Trust Strip */}
      <HeroSection />
      {/* Screen 2: Interactive 4-Tier & :free Live Price Comparator */}
      <FeaturedPricingSection />
      {/* Screen 3: 6-Tab SSR Shiki Terminal + Agent llms.txt Prompt */}
      <CodeSection />
      {/* Screen 4: 4-Cell Engineering Trust HUD */}
      <TrustArchitectureSection />
      {/* Screen 5: Live Model Ticker + 6 Verified Client Integration Cards */}
      <ModelTicker />
      <IntegrationBanner />
      {/* Screen 6: 10-Question Native <details> GEO FAQ + Dual CTA */}
      <FaqSection />
      <CtaSection />
    </div>
  );
};
