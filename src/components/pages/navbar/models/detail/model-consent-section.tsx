"use client";

import { ProviderConsentDialog } from "@/components/elements/model/provider-consent-panel";
import { ProviderList } from "@/components/pages/navbar/consents/provider-list";
import type { ProviderHandlers } from "@/components/pages/navbar/consents/provider-parts";
import {
  otherProviderRow,
  type ProviderRow,
} from "@/components/pages/navbar/consents/provider-rows";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  useModelProviderConsentsQuery,
  useRevokeProviderConsentMutation,
} from "@/hooks/auth/provider-consent-hook";
import { Link } from "@/i18n/navigation";
import type { getVendorTheme } from "@/lib/config/vendor-registry";
import { DataTableId } from "@/lib/types/enums";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function ModelConsentSection(props: {
  model: string;
  theme: ReturnType<typeof getVendorTheme>;
}) {
  const t = useTranslations();
  const query = useModelProviderConsentsQuery(props.model);
  const revokeMutation = useRevokeProviderConsentMutation();
  // undefined: closed; [] grants every missing provider of the model.
  const [granting, setGranting] = useState<string[] | undefined>();

  if (!query.data) return null;

  const providers = query.data.providers ?? [];
  const missing = providers.filter((p) => p.status === "missing");
  const covered = providers.filter((p) => p.status !== "missing");
  const others = (query.data.other_providers ?? []).map(otherProviderRow);
  const rows: ProviderRow[] = [...missing, ...covered, ...others].filter(
    (p) => p.active,
  );
  const handlers: ProviderHandlers = {
    open: (alias) => setGranting([alias]),
    revoke: (alias) => revokeMutation.mutate({ body: { alias } }),
    revoking: revokeMutation.isPending,
  };

  const status =
    providers.length === 0
      ? t("PROVIDER_CONSENT.FOCUS.NONE_NEEDED", { model: props.model })
      : missing.length > 0
        ? t("PROVIDER_CONSENT.FOCUS.TITLE", { model: props.model })
        : t("PROVIDER_CONSENT.FOCUS.COVERED", { model: props.model });

  // A single expandable row (critic P1-4): the status sentence is the label,
  // the provider table and the grant action open on demand.
  return (
    <section className="mt-12">
      <details className="group border-border bg-card rounded-lg border">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-4 py-2.5 text-sm [&::-webkit-details-marker]:hidden">
          <Icon
            name="shield-check"
            className="text-muted-foreground size-4 shrink-0"
          />
          <span className="text-foreground font-medium">
            {t("SIDEBAR.CONSENTS")}
          </span>
          <span className="text-muted-foreground min-w-0 flex-1 truncate">
            {status}
          </span>
          <Icon
            name="chevron-down"
            className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="border-border space-y-3 border-t p-4">
          {missing.length > 0 && (
            <Button
              size="sm"
              className="rounded-md"
              onClick={() => setGranting([])}
            >
              {t("PROVIDER_CONSENT.FOCUS.GRANT_ALL", { count: missing.length })}
            </Button>
          )}
          {rows.length > 0 && (
            <ProviderList
              id={DataTableId.PROVIDER_CONSENTS_MODEL}
              providers={rows}
              view="table"
              handlers={handlers}
            />
          )}
          <Link
            href={{ pathname: "/consents", query: { model: props.model } }}
            className="matrix-link inline-block text-sm"
          >
            {t("MODELS.VIEW_DETAILS")}
          </Link>
        </div>
      </details>
      <ProviderConsentDialog
        open={granting !== undefined}
        model={granting?.length === 0 ? props.model : undefined}
        aliases={granting}
        onClose={() => setGranting(undefined)}
      />
    </section>
  );
}
