"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { demoModelIds, findStudioModel } from "@/lib/studio/catalog";
import type { StudioMediaType } from "@/lib/studio/demo-manifest";
import { modelHref } from "@/lib/utils/base";
import { useTranslations } from "next-intl";
import { LivePrice, useStudioCatalog } from "./studio-shared";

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
              <Link
                href={modelHref(model.model_name, model.vendor)}
                prefetch={false}
                className="border-border bg-card matrix-hover flex items-center gap-3 border px-4 py-3"
              >
                <VendorIcon vendor={model.vendor} size={18} color />
                <span className="text-foreground min-w-0 flex-1 truncate font-mono text-sm">
                  {model.model_name}
                </span>
                <LivePrice modelId={model.model_name} />
              </Link>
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
