import { MatrixRainCanvasLazy } from "@/components/elements/fx/matrix-rain-canvas-lazy";
import { ModelTicker } from "@/components/elements/fx/model-ticker";
import React from "react";
import { ChatSection } from "./chat-section";
import { CodeSection } from "./code-section";
import { CtaSection } from "./cta-section";
import { FaqSection } from "./faq-section";
import { HeroSection } from "./hero-section";
import { IntegrationBanner } from "./integration-banner";
import { PricingSection } from "./pricing-section";

export const Home: React.FC = () => {
  return (
    // .wanmo-matrix-home scopes the matrix tokens and every .matrix-* rule in
    // globals.css to this page.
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
      <IntegrationBanner />
      <ModelTicker />
      <PricingSection />
      <ChatSection />
      <CodeSection />
      <FaqSection />
      <CtaSection />
    </div>
  );
};
