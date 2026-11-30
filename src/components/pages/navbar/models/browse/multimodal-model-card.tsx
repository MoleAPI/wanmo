import {
  resolveMultimodalCover,
  COVER_WIDTH,
  COVER_HEIGHT,
  type MultimodalModality,
} from "@/lib/api/multimodal-cover";
import { ProceduralCover } from "./procedural-cover";

// Decorative: the corner pills and the text lines name the modality and vendor.
// The home showcase (model-gallery-section.tsx) draws the same cover.
export function MultimodalCover(props: {
  vendor: string;
  modelName: string;
  modality: MultimodalModality;
}) {
  const cover = resolveMultimodalCover(props.modelName, props.modality);

  if (cover.kind === "raster") {
    return (
      <picture>
        <source srcSet={cover.avif} type="image/avif" />
        {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized covers; no optimizer round trip */}
        <img
          src={cover.webp}
          width={COVER_WIDTH}
          height={COVER_HEIGHT}
          loading="lazy"
          decoding="async"
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
        />
      </picture>
    );
  }

  return (
    <ProceduralCover
      art={cover.art}
      vendor={props.vendor}
      modelName={props.modelName}
      modalityIcon={props.modality === "audio" ? "mic" : props.modality}
    />
  );
}
