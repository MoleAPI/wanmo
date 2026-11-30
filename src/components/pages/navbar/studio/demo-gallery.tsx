"use client";

import { ModelCard } from "@/components/elements/model/model-card";
import {
  ModelFilters,
  useMediaModelFilters,
} from "@/components/elements/model/model-filters";
import { selectStudioModels } from "@/lib/studio/catalog";
import type { StudioLocale, StudioMediaType } from "@/lib/studio/demo-manifest";
import { useStudioCatalog } from "./studio-shared";

export function DemoGallery({
  mediaType,
}: {
  mediaType: StudioMediaType;
  locale: StudioLocale;
}) {
  const catalog = useStudioCatalog();
  const models = selectStudioModels(catalog.models, mediaType);
  const filter = useMediaModelFilters(models, mediaType);
  return (
    <div>
      <ModelFilters models={models} kind={mediaType} filter={filter} />
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filter.models.map((model) => (
          <li key={model.model_name}>
            <ModelCard model={model} />
          </li>
        ))}
      </ul>
    </div>
  );
}
