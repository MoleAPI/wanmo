import { MatrixRainCanvasLazy } from "@/components/elements/fx/matrix-rain-canvas-lazy";
import React from "react";
import { CodeSection } from "./code-section";
import { CtaSection } from "./cta-section";
import { FaqSection } from "./faq-section";
import { HeroSection } from "./hero-section";
import { IntegrationBanner } from "./integration-banner";
import { WorkspaceSection } from "./workspace-section";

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
      {/* Order is part of the spec: hero, client categories, workspace,
          quickstart, FAQ, CTA. No live model ticker (critic v2: it competed
          with Quick Connect) and no plans on home: nav and CTAs lead to
          /pricing. */}
      <HeroSection />
      <IntegrationBanner />
      <WorkspaceSection />
      <CodeSection />
      <FaqSection />
      <CtaSection />
    </div>
  );
};
