"use client";
import { useTranslations } from "next-intl";
import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { KeySetup } from "../tokens/key-setup";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics";
import { rpc } from "@/lib/rpc";
import { handleElysia } from "@/lib/utils/base";
import { RequestError } from "@/components/elements/content/request-error";
import { extractErrorDetail } from "@/lib/utils/client";
export function Starter({
  id,
  onDismiss,
}: {
  id: number;
  onDismiss: () => void;
}) {
  const t = useTranslations();
  // Start the catalog fetch alongside key resolution.
  usePricingCatalogQuery();
  const setup = useQuery({
    queryKey: ["starter", id],
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const data = handleElysia(
        await rpc.api.billing.token.starter.post(undefined, {
          fetch: { signal: AbortSignal.timeout(12000) },
        }),
      );
      if (data.created) trackEvent("key_created", {});
      return data;
    },
  });
  return (
    <section className="bg-card grid min-w-0 grid-cols-1 gap-3 border p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-medium">{t("STARTER.TITLE")}</h2>
        <Button
          size="icon"
          variant="ghost"
          aria-label={t("COMMON.CLOSE")}
          onClick={onDismiss}
        >
          <Icon name="x" />
        </Button>
      </div>
      {setup.data?.key ? (
        <KeySetup
          apiKey={"sk-" + setup.data.key}
          allowedModels={setup.data.models ?? []}
          showTest
        />
      ) : setup.isPending ? (
        <div role="status">
          {t("CONSOLE.PREPARE")}
          <Skeleton className="mt-2 h-24" />
        </div>
      ) : (
        <>
          {setup.error ? (
            <RequestError {...extractErrorDetail(setup.error)} />
          ) : (
            t("TOKEN.ERROR.FETCH_KEY")
          )}
          <Link className="underline" href="/token">
            {t("TOKEN.TABLE.KEY")}
          </Link>
        </>
      )}
      {!setup.isPending && (!setup.data?.key || setup.data.models == null) && (
        <Button
          variant="outline"
          disabled={setup.isFetching}
          onClick={() => setup.refetch()}
        >
          {t("MAIN.ACTIONS.TRY_AGAIN")}
        </Button>
      )}
    </section>
  );
}
