"use client";

import {
  DataTableRowActions,
  type RowAction,
} from "@/components/elements/table/data-table-row-actions";
import {
  ccSwitchApps,
  ccSwitchLink,
  desktopApps,
  desktopLink,
} from "@/components/pages/docs/cli/cc-switch/cc-switch-link";
import { Link } from "@/i18n/navigation";
import { useDeepLink } from "@/hooks/ui/use-deep-link";
import {
  Dialog,
  DialogTrigger,
  DialogHeader,
  DialogTitle,
  DialogContent,
  DialogDescription,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useFetchTokenKeyMutation,
  useDeleteTokenMutation,
  useToggleTokenStatusMutation,
} from "@/hooks/billing/token-hook";
import { usePricingVendorsQuery } from "@/hooks/models/pricing-hook";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { confirm } from "@/components/ui/confirm";
import { renderQuota } from "@/lib/config/constants";
import { safeJsonParse } from "@/lib/utils/base";
import type { TokenResponse } from "@/openapi";
import type { CellContext } from "@tanstack/react-table";
import type { TableFeats } from "@/lib/config/table-features";
import { formatLongDate } from "@/lib/utils/format/date";
import { useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { editingTokenAtom } from "./token-list";
import { obfuscateApiKey } from "@/store/client-store";
import { trackEvent } from "@/lib/analytics";
import { copyToClipboardAsync } from "@/lib/utils/base";

export type TokenRow = NonNullable<TokenResponse>;

const MODEL_PREVIEW_CAP = 12;
// A token spanning every vendor rendered ~45 icons, widening the row past the
// viewport. The tooltip already lists the models behind them.
const VENDOR_ICON_CAP = 8;

export function TokenStatusCell(props: CellContext<TableFeats, TokenRow>) {
  const t = useTranslations();
  const isEnabled = props.row.original.status === 1;
  return (
    <Badge
      variant={isEnabled ? "default" : "destructive"}
      className={isEnabled ? "bg-green-500/10 text-green-500" : ""}
    >
      {isEnabled ? t("TOKEN.ENUM.ENABLED") : t("TOKEN.ENUM.DISABLED")}
    </Badge>
  );
}

export function TokenQuotaCell(props: CellContext<TableFeats, TokenRow>) {
  const t = useTranslations();
  return (
    <span className="font-mono text-sm tabular-nums">
      {props.row.original.unlimited_quota
        ? t("TOKEN.UNLIMITED")
        : `${renderQuota(props.row.original.used_quota)} / ${renderQuota(props.row.original.remain_quota)}`}
    </span>
  );
}

export function TokenKeyCell(props: CellContext<TableFeats, TokenRow>) {
  return (
    <code className="bg-muted text-foreground w-fit rounded px-1.5 py-0.5 font-mono text-xs">
      {obfuscateApiKey(`sk-${props.row.original.key}`)}
    </code>
  );
}

export function TokenGroupCell(props: CellContext<TableFeats, TokenRow>) {
  const t = useTranslations();
  const token = props.row.original;
  const pricingQuery = usePricingVendorsQuery();
  const models = pricingQuery.data?.model_vendors ?? [];

  const mapping = safeJsonParse<Record<string, string[]>>(
    token.group_mapping,
    {},
  );
  const mappedModels = Object.keys(mapping);

  if (mappedModels.length === 0) {
    return (
      <span className="text-muted-foreground font-mono text-xs">
        {token.group || "-"}
      </span>
    );
  }

  const vendors = new Set<string>();
  for (const name of mappedModels) {
    vendors.add(models.find((m) => m.model_name === name)?.vendor ?? "unknown");
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger className="flex items-center gap-1">
          <span className="text-muted-foreground font-mono text-xs">
            {token.group || "auto"}
          </span>
          <span className="text-primary font-mono text-xs">
            +{mappedModels.length}
          </span>
          {[...vendors].slice(0, VENDOR_ICON_CAP).map((vendor) => (
            <VendorIcon key={vendor} vendor={vendor} size={16} />
          ))}
          {vendors.size > VENDOR_ICON_CAP && (
            <span className="text-muted-foreground font-mono text-[11px]">
              {t("TOKEN.MODELS_MORE", {
                count: vendors.size - VENDOR_ICON_CAP,
              })}
            </span>
          )}
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          <ul className="space-y-0.5 text-xs">
            {mappedModels.slice(0, MODEL_PREVIEW_CAP).map((name) => (
              <li key={name} className="font-mono">
                {name}
              </li>
            ))}
          </ul>
          {mappedModels.length > MODEL_PREVIEW_CAP && (
            <p className="text-muted-foreground mt-1 text-xs">
              {t("TOKEN.MODELS_MORE", {
                count: mappedModels.length - MODEL_PREVIEW_CAP,
              })}
            </p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function TokenModelsCell(props: CellContext<TableFeats, TokenRow>) {
  const t = useTranslations();
  const token = props.row.original;
  const pricingQuery = usePricingVendorsQuery();
  const models = pricingQuery.data?.model_vendors ?? [];

  const modelNames = token.model_limits_enabled
    ? (token.model_limits ?? "").split(",").filter(Boolean)
    : [];
  if (modelNames.length === 0) {
    return (
      <span className="text-muted-foreground text-xs">
        {t("TOKEN.ALL_MODELS")}
      </span>
    );
  }

  const vendorModels = new Map<string, string[]>();
  for (const name of modelNames) {
    const found = models.find((m) => m.model_name === name);
    const vendor = found?.vendor ?? "unknown";
    const list = vendorModels.get(vendor);
    if (list) list.push(name);
    else vendorModels.set(vendor, [name]);
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger className="flex items-center gap-1">
          {[...vendorModels.keys()].slice(0, VENDOR_ICON_CAP).map((vendor) => (
            <VendorIcon key={vendor} vendor={vendor} size={16} />
          ))}
          {vendorModels.size > VENDOR_ICON_CAP && (
            <span className="text-muted-foreground font-mono text-[11px]">
              {t("TOKEN.MODELS_MORE", {
                count: vendorModels.size - VENDOR_ICON_CAP,
              })}
            </span>
          )}
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          <ul className="space-y-0.5 text-xs">
            {modelNames.slice(0, MODEL_PREVIEW_CAP).map((name) => (
              <li key={name} className="font-mono">
                {name}
              </li>
            ))}
          </ul>
          {modelNames.length > MODEL_PREVIEW_CAP && (
            <p className="text-muted-foreground mt-1 text-xs">
              {t("TOKEN.MODELS_MORE", {
                count: modelNames.length - MODEL_PREVIEW_CAP,
              })}
            </p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function TokenActionCell(props: CellContext<TableFeats, TokenRow>) {
  const t = useTranslations();
  const setEditingToken = useSetAtom(editingTokenAtom);
  const toggleMutation = useToggleTokenStatusMutation();
  const deleteMutation = useDeleteTokenMutation();
  const token = props.row.original;
  const isEnabled = token.status === 1;

  const fetchKey = useFetchTokenKeyMutation();
  const toggleLabel = isEnabled ? t("TOKEN.DISABLE") : t("TOKEN.ENABLE");
  const actions: RowAction[] = [
    {
      value: "delete",
      label: "TOKEN.DELETE.BUTTON",
      icon: <Icon name="trash-2" className="mr-2 h-3.5 w-3.5" />,
      variant: "destructive",
      disabled: deleteMutation.isPending,
      onClick: async () => {
        if (await confirmTokenDelete(t))
          deleteMutation.mutate(
            { id: token.id },
            {
              onSuccess: () => toast.success(t("TOKEN.SUCCESS.DELETED")),
            },
          );
      },
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1 lg:w-64 lg:justify-end">
      <Button
        size="icon-sm"
        variant="ghost"
        className="max-lg:size-10"
        title={t("TOKEN.COPY_KEY")}
        aria-label={t("TOKEN.COPY_KEY")}
        disabled={fetchKey.isPending}
        onClick={() =>
          copyToClipboardAsync(() =>
            fetchKey
              .mutateAsync({ id: token.id })
              .then((data) => `sk-${data.key}`),
          )
            .then(() => {
              trackEvent("api_key_copy", { surface: "tokens" });
              toast.success(t("TOKEN.SUCCESS.KEY_COPIED"));
            })
            .catch(() => toast.error(t("TOKEN.ERROR.FETCH_KEY")))
        }
      >
        <Icon name="copy" className="size-4" />
      </Button>
      <Dialog key={token.id}>
        <DialogTrigger
          render={
            <Button
              size="sm"
              variant="outline"
              disabled={!isEnabled}
              className="max-lg:h-10"
              aria-label={t("TOKEN.CONNECT")}
            />
          }
        >
          <Icon name="arrow-left-right" className="size-4" />
          {t("TOKEN.CONNECT")}
        </DialogTrigger>
        <DialogContent className="max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("TOKEN.CONNECT")}</DialogTitle>
            <DialogDescription className="break-all">
              {token.name} · {t("TOKEN.CONNECT_HINT")}
            </DialogDescription>
          </DialogHeader>
          <TokenImports tokenId={token.id} />
        </DialogContent>
      </Dialog>
      <Button
        size="icon-sm"
        variant="ghost"
        className="max-lg:size-10"
        title={t("TOKEN.EDIT")}
        aria-label={t("TOKEN.EDIT")}
        onClick={() => setEditingToken(token)}
      >
        <Icon name="pencil" className="size-4" />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        className="max-lg:size-10"
        title={toggleLabel}
        aria-label={toggleLabel}
        disabled={toggleMutation.isPending}
        onClick={() =>
          toggleMutation.mutate(
            { body: { ...token, status: isEnabled ? 2 : 1 } },
            {
              onSuccess: () => toast.success(t("TOKEN.SUCCESS.STATUS_CHANGED")),
            },
          )
        }
      >
        <Icon name={isEnabled ? "power-off" : "power"} className="size-4" />
      </Button>
      <DataTableRowActions row={props.row} actions={actions} />
    </div>
  );
}

export function TokenDateCell(props: CellContext<TableFeats, TokenRow>) {
  const t = useTranslations();
  const value =
    props.row.original[props.column.id as "created_time" | "expired_time"];
  return (
    <span className="text-muted-foreground font-mono text-xs">
      {value === -1 ? t("TOKEN.FORM.NEVER_EXPIRES") : formatLongDate(value)}
    </span>
  );
}

export function TokenEmptyState(props: { onCreate: () => void }) {
  const t = useTranslations();
  return (
    <div className="flex flex-col items-center gap-3">
      <Icon name="key" className="text-muted-foreground h-8 w-8" />
      <span className="text-muted-foreground text-sm">
        {t("TOKEN.NO_TOKENS")}
      </span>
      <Button size="sm" onClick={props.onCreate}>
        <Icon name="plus" data-icon="inline-start" className="h-4 w-4" />
        {t("TOKEN.CREATE")}
      </Button>
    </div>
  );
}

export function confirmTokenDelete(
  t: ReturnType<typeof useTranslations<never>>,
) {
  return confirm({
    title: t("TOKEN.DELETE.TITLE"),
    description: t("TOKEN.DELETE.DESCRIPTION"),
    confirmLabel: t("TOKEN.DELETE.BUTTON"),
    cancelLabel: t("COMMON.CANCEL"),
    destructive: true,
  });
}

function TokenImports({ tokenId }: { tokenId: number }) {
  const fetchKey = useFetchTokenKeyMutation();
  const t = useTranslations();
  const { openDeepLink, showInstall, installRef } = useDeepLink();
  function guide(slug: string, label: string) {
    return (
      <Link
        target="_blank"
        rel="noopener noreferrer"
        prefetch={false}
        href={{ pathname: "/docs/integrations/[slug]", params: { slug } }}
        className="text-primary inline-flex min-h-10 shrink-0 items-center gap-1 text-sm hover:underline"
        aria-label={label + " · " + t("MODEL_PAGE.VIEW_DOCS")}
      >
        {t("MODEL_PAGE.VIEW_DOCS")}
        <Icon name="external-link" className="size-3.5" />
      </Link>
    );
  }
  function row(
    app: (typeof desktopApps)[number] | (typeof ccSwitchApps)[number],
  ) {
    return (
      <div key={app.label} className="flex items-center gap-3">
        <Button
          className="h-10 min-w-0 flex-1 justify-start"
          variant="outline"
          disabled={fetchKey.isPending}
          onClick={(e) =>
            fetchKey.mutate(
              { id: tokenId },
              {
                onSuccess: ({ key }) =>
                  openDeepLink(
                    e,
                    "app" in app
                      ? ccSwitchLink(app, "sk-" + key)
                      : desktopLink(app.slug, "sk-" + key),
                  ),
              },
            )
          }
        >
          <Icon name="arrow-up-right" className="size-4" />
          {app.label}
        </Button>
        {guide("app" in app ? (app.slug ?? app.app) : app.slug, app.label)}
      </div>
    );
  }
  return (
    <div className="grid gap-2">
      {desktopApps.map(row)}
      <div className="mt-1 flex items-center justify-between gap-2 border-t pt-1 text-sm font-medium">
        {t("DOCS.SETUP.BUTTON")}
        {guide("cc-switch", "CC Switch")}
      </div>
      {ccSwitchApps.map(row)}
      {showInstall && (
        <div
          ref={installRef}
          role="status"
          className="text-muted-foreground text-sm"
        >
          {t("TOKEN.CONNECT_HELP")}
        </div>
      )}
      <Link
        className="text-primary mt-2 inline-flex min-h-10 items-center gap-1 text-sm hover:underline"
        target="_blank"
        rel="noopener noreferrer"
        href="/docs/integrations"
      >
        {t("HOME.CODE.READ_DOCS")}
        <Icon name="external-link" className="size-3.5" />
      </Link>
    </div>
  );
}
