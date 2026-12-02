import { LanguageToggle } from "@/components/toggle/language-toggle";
import { ThemeToggle } from "@/components/toggle/theme-toggle";
import { NavAuth } from "@/components/layout/nav/nav-auth";
import {
  StudioWorkspace,
  type StudioPreset,
} from "@/components/pages/navbar/studio/studio-workspace";
import { API_KEY_ENV_VAR, APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { getRequestSiteOrigin } from "@/lib/config/request-origin";
import getQueryClient from "@/lib/react-query/client";
import { queryKeys } from "@/lib/react-query/keys";
import {
  resolveStudioTemplate,
  sanitizeStudioModelId,
  studioLocale,
} from "@/lib/studio/demo-manifest";
import { studioCreateMetadata } from "@/lib/studio/seo";
import { serverLocale } from "@/lib/utils/server";
import {
  getCatalog,
  getImageModels,
} from "@/server/models/pricing/pricing.service";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// noindex, nofollow and out of the sitemap (privateRoutes.noindex).
export async function generateMetadata(props: Props): Promise<Metadata> {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  return studioCreateMetadata(locale, {
    title: t("STUDIO.CREATE.META.TITLE", APP_VALUES),
    description: t("STUDIO.CREATE.META.DESCRIPTION", APP_VALUES),
    keywords: t("STUDIO.CREATE.META.KEYWORDS", APP_VALUES),
  });
}

/** A shared link resolves its preset on the server. Private drafts stay in the browser. */
function readPreset(
  query: Record<string, string | string[] | undefined>,
): StudioPreset {
  const template = resolveStudioTemplate(query.template, query.v);
  if (template)
    return {
      kind: "template",
      templateId: template.demo.id,
      stale: template.stale,
    };
  const modelId = sanitizeStudioModelId(query.model);
  if (modelId) return { kind: "model", modelId };
  return query.template === undefined ? { kind: "none" } : { kind: "invalid" };
}

export default async function CreatePage(props: Props) {
  const locale = await serverLocale(props);
  const query = await props.searchParams;
  const preset = readPreset(query);

  // The workspace reads both lists in the browser from this same snapshot.
  // A failed read is not an error page: the selector says the catalog
  // cannot be read and the browser retries on its own.
  const queryClient = getQueryClient();
  const [catalog, imageModels] = await Promise.all([
    getCatalog().catch(() => null),
    getImageModels().catch(() => null),
  ]);
  if (catalog) queryClient.setQueryData(queryKeys.pricingCatalog(), catalog);
  if (imageModels)
    queryClient.setQueryData(queryKeys.pricingImageModels(), imageModels);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <StudioWorkspace
        key={JSON.stringify([
          query.tab,
          query.model,
          query.template,
          query.handoff,
        ])}
        authSlot={<><LanguageToggle /><ThemeToggle /><NavAuth /></>}
        locale={studioLocale(locale)}
        preset={preset}
        initialTab={
          query.tab === "text" || query.tab === "video" || query.tab === "image"
            ? query.tab
            : undefined
        }
        handoffId={typeof query.handoff === "string" ? query.handoff : null}
        apiUrl={env.apiUrl}
        siteOrigin={await getRequestSiteOrigin()}
        keyVar={API_KEY_ENV_VAR}
      />
    </HydrationBoundary>
  );
}
