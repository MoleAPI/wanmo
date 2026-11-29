import { Home } from "@/components/pages/navbar/home/home";
import { getPlansData } from "@/lib/api/page-data";
import getQueryClient from "@/lib/react-query/client";
import { queryKeys } from "@/lib/react-query/keys";
import { prefetchElysia } from "@/lib/react-query/prefetch";
import { rpc } from "@/lib/rpc";
import { JsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { buildSoftwareApplicationSchema } from "@/lib/seo/structured-data";
import { serverLocale } from "@/lib/utils/server";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations } from "next-intl/server";

export function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  return pageMetadata({
    props,
    namespace: "HOME",
    href: "/",
    badge: "hero",
  });
}

export default async function HomePage(props: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });

  const queryClient = getQueryClient();
  // Plans are public, so the anonymous cached page may carry them. Same
  // pattern as /pricing; an empty list renders no plans strip.
  const [[plans]] = await Promise.all([
    getPlansData().catch(() => [[], null] as const),
    prefetchElysia(
      queryClient,
      queryKeys.pricingCounts(),
      () => rpc.api.models.pricing.counts.get(),
      { public: true },
    ),
    prefetchElysia(
      queryClient,
      queryKeys.pricingVendors(),
      () => rpc.api.models.pricing.vendors.get(),
      { public: true },
    ),
    prefetchElysia(
      queryClient,
      queryKeys.pricingBrowse(),
      () => rpc.api.models.pricing.browse.get(),
      { public: true },
    ),
    prefetchElysia(
      queryClient,
      queryKeys.statsHistory(),
      () => rpc.api.ops.stats.history.get(),
      { public: true },
    ),
  ]);
  queryClient.setQueryData(queryKeys.subscriptionPlans(), plans);

  return (
    <>
      <JsonLd
        id="home-software-app"
        data={buildSoftwareApplicationSchema({
          locale,
          description: t("HOME.META.DESCRIPTION"),
        })}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <Home />
      </HydrationBoundary>
    </>
  );
}
