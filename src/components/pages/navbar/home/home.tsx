import { MatrixRainCanvasLazy } from "@/components/elements/fx/matrix-rain-canvas-lazy";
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
          the rain itself waits for the lazy canvas chunk. Light mode shows
          the metallic ribbons instead of rain (v2.4 §12): the canvas is
          display:none there and never starts its loop, and the ribbons are
          display:none in dark, where loading="lazy" keeps them unfetched. */}
      <div
        aria-hidden
        className="matrix-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <picture className="matrix-ribbons absolute inset-0 dark:hidden">
          <source
            srcSet="/images/home/light-metallic-ribbons.avif"
            type="image/avif"
          />
          {/* eslint-disable-next-line @next/next/no-img-element -- static decorative backdrop; next/image would add an optimizer round trip for one fixed asset */}
          <img
            src="/images/home/light-metallic-ribbons.webp"
            alt=""
            aria-hidden="true"
            width={1376}
            height={768}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        </picture>
        <MatrixRainCanvasLazy />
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
