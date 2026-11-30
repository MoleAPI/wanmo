import { MatrixRainCanvasLazy } from "@/components/elements/fx/matrix-rain-canvas-lazy";
import { RIBBONS_ASSET, shellUsesBackdrop } from "@/lib/theme/shell-themes";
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
          the rain itself waits for the lazy canvas chunk. Which layer a mode
          shows comes from the shell registry (src/lib/theme/shell-themes.ts):
          light paints the flowing metallic ribbons (v2.4 §12, v2.5 item 3),
          dark the rain. A layer whose mode is off is display:none, so the
          canvas never starts its loop and loading="lazy" keeps the ribbons
          unfetched. */}
      <div
        aria-hidden
        className="matrix-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {shellUsesBackdrop("ribbons") && (
          <div className="matrix-ribbons absolute inset-0">
            <RibbonsLayer layer="back" />
            <RibbonsLayer layer="front" />
            <span className="matrix-ribbons-sheen" />
          </div>
        )}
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

/** One ribbons layer. Both layers point at the same raster, so the browser
 *  fetches it once; the back one is mirrored and fainter in CSS. */
function RibbonsLayer(props: { layer: "front" | "back" }) {
  return (
    <picture className="matrix-ribbons-layer" data-layer={props.layer}>
      <source srcSet={RIBBONS_ASSET.avif} type="image/avif" />
      {/* eslint-disable-next-line @next/next/no-img-element -- static decorative backdrop; next/image would add an optimizer round trip for one fixed asset */}
      <img
        src={RIBBONS_ASSET.webp}
        alt=""
        aria-hidden="true"
        width={RIBBONS_ASSET.width}
        height={RIBBONS_ASSET.height}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover"
      />
    </picture>
  );
}
