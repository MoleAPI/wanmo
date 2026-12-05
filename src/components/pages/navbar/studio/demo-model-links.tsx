"use client";

import { ModelShowcaseCard } from "../home/model-showcase-card";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { demoModelIds, findStudioModel } from "@/lib/studio/catalog";
import type { StudioMediaType } from "@/lib/studio/demo-manifest";
import { useTranslations } from "next-intl";
import { useStudioCatalog } from "./studio-shared";

/**
 * Links to the detail pages of the models this landing page demos. Only a
 * model the catalog lists right now is linked, so no link here can land on
 * a missing page. With no catalog, the section points at /models instead.
 */
export function DemoModelLinks(props: { mediaType: StudioMediaType }) {
  const t = useTranslations();
  const catalog = useStudioCatalog();
  const listed = demoModelIds(props.mediaType)
    .map((id) => findStudioModel(catalog.models, id))
    .filter((model) => model !== null);

  return (
    <div>
      {listed.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {listed.map((model) => (
            <li key={model.model_name}>
              <ModelShowcaseCard model={model} modality={props.mediaType} />
            </li>
          ))}
        </ul>
      )}
      {catalog.status === "error" && (
        <p className="text-sm text-(--wm-text-secondary)">
          {t("STUDIO.COMMON.CATALOG_UNAVAILABLE")}
        </p>
      )}
      <Link
        href="/models"
        className="matrix-link mt-5 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        {t("STUDIO.LANDING.MODELS_ALL")}
        <Icon name="arrow-right" className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
