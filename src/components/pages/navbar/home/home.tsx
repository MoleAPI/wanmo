import { LightRibbonsCanvasLazy } from "@/components/elements/fx/light-ribbons-canvas-lazy";
import { MatrixRainCanvasLazy } from "@/components/elements/fx/matrix-rain-canvas-lazy";
import { shellUsesBackdrop } from "@/lib/theme/shell-themes";
import React from "react";
import { CodeSection } from "./code-section";
import { CtaSection } from "./cta-section";
import { FaqSection } from "./faq-section";
import { HeroSection } from "./hero-section";
import { IntegrationBanner } from "./integration-banner";
import { ModelGallerySection } from "./model-gallery-section";
import { WorkspaceSection } from "./workspace-section";

export const Home: React.FC = () => {
  return (
    <div className="wanmo-matrix-home relative">
      {/* Server-rendered so the matrix backdrop is in the first paint; only
          the canvases wait for their lazy chunks. Which layer a mode shows
          comes from the shell registry (src/lib/theme/shell-themes.ts):
          light draws the live vector silk ribbons (v2.6 item 3), dark the
          rain. A layer whose mode is off is display:none and its canvas
          never starts a loop. The veil stays on top of both. */}
      <div
        aria-hidden
        className="matrix-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {shellUsesBackdrop("ribbons") && <LightRibbonsCanvasLazy />}
        {shellUsesBackdrop("rain") && <MatrixRainCanvasLazy />}
        <div className="matrix-veil absolute inset-0" />
      </div>
      {/* Order is part of the spec (v2.3): hero, model gallery, client
          categories, workspace, quickstart, FAQ, CTA. No live model ticker
          (critic v2: it competed with Quick Connect) and no plans on home:
          nav and CTAs lead to /pricing. */}
      <HeroSection />
      <ModelGallerySection />
      <IntegrationBanner />
      <WorkspaceSection />
      <CodeSection />
      <FaqSection />
      <CtaSection />
    </div>
  );
};
