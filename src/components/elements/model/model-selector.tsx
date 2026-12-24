"use client";

import { LoginLink } from "@/components/elements/brand/login-link";
import { withResolvedVendor } from "@/lib/api/model-vendor";
import { cardPrice } from "@/lib/api/multimodal-cover";
import { PRICE_UNIT_LABEL } from "@/components/pages/navbar/models/browse/multimodal-model-card";
import type { PricingCatalogModel } from "@/openapi";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { Icon } from "@/components/ui/icon";
import { Link, useRouter } from "@/i18n/navigation";
import { modelHref } from "@/lib/utils/base";
import { formatPriceCompact } from "@/lib/utils/format/number";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useCustomProvidersQuery } from "@/hooks/ai/custom-providers-hook";
import { AUTO_GROUP } from "@/lib/config/constants";
import {
  type GroupEntry,
  isUsageTiered,
  resolveModelPricing,
  type ModelWithPublicPricing,
  groupDisplayLabel,
  groupModelsByType,
} from "@/lib/api/pricing";
import {
  makeCustomModelId,
  parseCustomModelId,
} from "@/lib/ai/chat/custom-provider-id";
import {
  useModelGroupPin,
  usePricingCatalogQuery,
} from "@/hooks/models/pricing-hook";
import {
  type ModelStatusInfo,
  useModelStatusMap,
} from "@/hooks/models/model-status-hook";
import { UptimeDot } from "@/components/elements/model/uptime-dot";
import {
  GroupDataPolicyBadges,
  OwnPurposeBadge,
} from "@/components/elements/model/group-data-policy";
import type { GroupProviders } from "@/lib/validation/data-policy";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { atomWithStorage } from "jotai/utils";
import { useAtom } from "jotai";
import type { TranslationKey } from "@/lib/config/constants";
import { useTranslations } from "next-intl";
import { useState } from "react";

const recentModelsAtom = atomWithStorage<string[]>("recent-chat-models", []);

type ModelSelectorProps = {
  models?: readonly PricingCatalogModel[];
  value: string | null;
  onChange: (model: string) => void;
  group: string | null;
  onGroupChange: (group: string | null) => void;
  bestDeal?: { active: boolean; onOpen: () => void };
  /** Controlled open state, for callers that open the picker from elsewhere. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

type CustomProvider = NonNullable<
  ReturnType<typeof useCustomProvidersQuery>["data"]
>[number];

function FreeBadge(props: { label: string; shrink?: boolean }) {
  return (
    <span
      className={cn(
        "rounded bg-emerald-500/15 px-1 py-0.5 text-[10px] leading-none font-medium text-emerald-700 dark:text-emerald-300",
        props.shrink && "shrink-0",
      )}
    >
      {props.label}
    </span>
  );
}

function TypeFilterBadges(props: {
  tags: string[];
  typeFilter: string | null;
  onFilterChange: (tag: string | null) => void;
}) {
  const t = useTranslations();
  return (
    <div className="flex gap-1 overflow-x-auto border-b px-2 py-1.5">
      <Badge
        variant={props.typeFilter === null ? "default" : "outline"}
        data-testid="model-type-filter-all"
        className="cursor-pointer text-xs"
        onClick={() => props.onFilterChange(null)}
      >
        {t("CHAT.FILTER_ALL")}
      </Badge>
      {props.tags.map((tag) => (
        <Badge
          key={tag}
          variant={props.typeFilter === tag ? "default" : "outline"}
          data-testid={`model-type-filter-${tag}`}
          className="cursor-pointer text-xs"
          onClick={() =>
            props.onFilterChange(props.typeFilter === tag ? null : tag)
          }
        >
          {t(
            (
              {
                text: "MODELS.MODALITY.TEXT",
                image: "MODELS.MODALITY.IMAGE",
                video: "MODELS.MODALITY.VIDEO",
                audio: "MODELS.MODALITY.AUDIO",
              } as Record<string, TranslationKey>
            )[tag.toLowerCase()] ?? "DASHBOARD.OTHER",
          )}
        </Badge>
      ))}
    </div>
  );
}

type CatalogModel = ModelWithPublicPricing<PricingCatalogModel>;

function CatalogModelItem(props: {
  model: CatalogModel;
  checked: boolean;
  disabled: boolean;
  status?: ModelStatusInfo;
  onPick: () => void;
  section?: string;
}) {
  const t = useTranslations();
  const model = props.model;
  const price = cardPrice(model, resolveModelPricing(model));
  return (
    <CommandItem
      value={`${props.section ?? "vendor"}:${model.model_name}`}
      keywords={[
        model.model_name,
        model.vendor,
        ...(model.is_free ? ["free"] : []),
      ]}
      data-testid={`model-option-${model.model_name}`}
      data-model={model.model_name}
      data-model-type={model.type}
      data-free={model.is_free || undefined}
      data-checked={props.checked || undefined}
      onSelect={() => {
        props.onPick();
      }}
      className={cn(
        "flex-wrap text-xs sm:flex-nowrap",
        props.disabled && "cursor-pointer",
      )}
    >
      <VendorIcon vendor={model.vendor} size={14} color />
      <span className="min-w-0 basis-[calc(100%-2rem)] sm:flex-1 sm:basis-auto">
        <span className="block truncate font-mono">{model.model_name}</span>
        {model.metadata?.contextWindow && (
          <span className="text-muted-foreground text-xs">
            {model.metadata.contextWindow.toLocaleString()} ·{" "}
            {t("MODELS.LIST.CONTEXT")}
          </span>
        )}
      </span>
      <span className="text-muted-foreground flex shrink-0 items-center gap-1">
        {model.metadata?.supportsVision && (
          <Icon
            name="eye"
            className="size-3"
            aria-label={t("MODELS.CAPABILITY.VISION")}
          />
        )}
        {model.metadata?.supportsTools && (
          <Icon
            name="wrench"
            className="size-3"
            aria-label={t("MODELS.CAPABILITY.TOOLS")}
          />
        )}
        {model.metadata?.isReasoning && (
          <Icon
            name="brain"
            className="size-3"
            aria-label={t("MODELS.CAPABILITY.REASONING")}
          />
        )}
      </span>
      <UptimeDot info={props.status} />
      <OwnPurposeBadge ownPurpose={model.own_purpose} />
      {!model.is_free && (
        <span className="text-muted-foreground ml-6 shrink-0 text-xs tabular-nums sm:ml-0">
          {price.kind === "tiered"
            ? t("MODELS.PRICE.TIERED")
            : price.kind === "tokens"
              ? `${formatPriceCompact(price.input)} / ${formatPriceCompact(price.output)} / M`
              : `${formatPriceCompact(price.value)} ${t(PRICE_UNIT_LABEL[price.unit])}`}
        </span>
      )}
      {model.is_free && <FreeBadge label={t("CHAT.MODEL.FREE_BADGE")} shrink />}
      <Link
        href={modelHref(model.model_name, model.vendor)}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="text-muted-foreground hover:text-foreground shrink-0"
        aria-label={t("CHAT.MODEL.OPEN_PAGE")}
      >
        <Icon name="external-link" className="h-3 w-3" />
      </Link>
      {props.disabled && (
        <span
          className="text-muted-foreground shrink-0"
          title={t("CHAT.MODEL.LOGIN_REQUIRED")}
        >
          <span className="flex items-center gap-1 text-xs">
            <Icon name="lock" className="h-3 w-3" />
            {t("CHAT.MODEL.LOGIN_REQUIRED")}
          </span>
        </span>
      )}
    </CommandItem>
  );
}

const CUSTOM_TYPE_TAG = { text: "Text", image: "Image", video: "Video" };

function CustomProviderItems(props: {
  providers: CustomProvider[];
  typeFilter: string | null;
  value: string | null;
  onPick: (id: string) => void;
}) {
  const t = useTranslations();
  const router = useRouter();
  return (
    <CommandGroup heading={t("CHAT.MODEL.CUSTOM_PROVIDERS")}>
      {props.providers.flatMap((provider) =>
        (provider.models ?? [])
          .filter(
            (model) =>
              props.typeFilter === null ||
              CUSTOM_TYPE_TAG[model.type ?? "text"] === props.typeFilter,
          )
          .map((model) => {
            const id = makeCustomModelId(provider.id, model.key);
            return (
              <CommandItem
                key={id}
                value={id}
                keywords={[provider.name, model.label, model.key]}
                data-testid={`model-option-${id}`}
                data-model={id}
                data-checked={id === props.value || undefined}
                onSelect={() => props.onPick(id)}
                className="text-xs"
              >
                <Icon
                  name={
                    model.type === "video"
                      ? "video"
                      : model.type === "image"
                        ? "image"
                        : "server"
                  }
                  className="h-3.5 w-3.5 shrink-0"
                />
                <span className="min-w-0 flex-1 truncate font-mono">
                  {provider.name} / {model.label}
                </span>
              </CommandItem>
            );
          }),
      )}
      <CommandItem
        value="custom-providers-manage"
        keywords={[t("CHAT.CUSTOM_PROVIDER.MANAGE")]}
        onSelect={() => router.push("/chat/providers")}
        className="text-muted-foreground text-xs"
      >
        <Icon name="settings-2" className="h-3.5 w-3.5 shrink-0" />
        <span>{t("CHAT.CUSTOM_PROVIDER.MANAGE")}</span>
      </CommandItem>
    </CommandGroup>
  );
}

function GroupSubmenu(props: {
  value: string | null;
  group: string | null;
  onGroupChange: (group: string | null) => void;
  groupEntries: GroupEntry[];
  enableGroups: string[];
  groupProviders: GroupProviders;
  usableGroup: Record<string, string>;
}) {
  const t = useTranslations();
  const [groupOpen, setGroupOpen] = useState(false);
  const siblingGroups = props.groupEntries.map((e) => e.group);
  const selectedGroupEntry = props.group
    ? props.groupEntries.find((e) => e.group === props.group)
    : null;

  return (
    <Popover open={groupOpen} onOpenChange={setGroupOpen}>
      <PopoverTrigger
        data-testid="group-submenu-trigger"
        data-group={props.group || "auto"}
        className="hover:bg-accent flex w-full items-center justify-between border-t px-3 py-2 text-xs"
      >
        <span className="text-muted-foreground">{t("CHAT.GROUP.SELECT")}</span>
        <span className="flex items-center gap-1.5">
          <span className="truncate font-mono text-xs">
            {props.group
              ? groupDisplayLabel(props.group, props.value, {
                  usableGroup: props.usableGroup,
                  siblingGroups,
                })
              : t("CHAT.GROUP.AUTO")}
            {selectedGroupEntry && (
              <span className="text-muted-foreground ml-1">
                {selectedGroupEntry.ratio}x
              </span>
            )}
          </span>
          <Icon
            name="chevron-right"
            className="text-muted-foreground h-3.5 w-3.5 shrink-0"
          />
        </span>
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={4}
        className="max-h-[min(20rem,var(--available-height,20rem))] w-60 gap-0 overflow-y-auto p-1"
      >
        <button
          type="button"
          data-testid="group-option-auto"
          data-group="auto"
          data-checked={!props.group || undefined}
          onClick={() => {
            props.onGroupChange(null);
            setGroupOpen(false);
          }}
          className="hover:bg-accent flex w-full items-center justify-between rounded px-2 py-1.5 text-xs"
        >
          <span className="font-mono">{t("CHAT.GROUP.AUTO")}</span>
          {!props.group && <Icon name="check" className="h-3.5 w-3.5" />}
        </button>
        {props.groupEntries.map((entry) => {
          const groupDisabled =
            props.enableGroups.length > 0 &&
            !props.enableGroups.includes(entry.group);
          return (
            <button
              key={entry.group}
              type="button"
              disabled={groupDisabled}
              data-testid={`group-option-${entry.group}`}
              data-group={entry.group}
              data-checked={entry.group === props.group || undefined}
              onClick={() => {
                props.onGroupChange(entry.group);
                setGroupOpen(false);
              }}
              className={cn(
                "hover:bg-accent flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-xs",
                groupDisabled &&
                  "pointer-events-none opacity-40 hover:bg-transparent",
              )}
            >
              <span
                className="min-w-0 flex-1 truncate text-left font-mono"
                title={entry.group}
              >
                {groupDisplayLabel(entry.group, props.value, {
                  usableGroup: props.usableGroup,
                  siblingGroups,
                })}
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                <GroupDataPolicyBadges
                  policy={props.groupProviders[entry.group]}
                />
                <span className="text-muted-foreground">{entry.ratio}x</span>
                {entry.group === props.group && (
                  <Icon name="check" className="h-3.5 w-3.5" />
                )}
              </span>
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}

export function ModelPicker(props: ModelSelectorProps) {
  const t = useTranslations();
  const [localOpen, setLocalOpen] = useState(false);
  const open = props.open ?? localOpen;
  const setOpen = (next: boolean) => {
    setLocalOpen(next);
    props.onOpenChange?.(next);
  };
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  // Kept across close: picking a model closes the popover, and comparing
  // several models of one family otherwise means retyping the query each time.
  const [search, setSearch] = useState("");
  const [recentModels, setRecentModels] = useAtom(recentModelsAtom);
  const pricingQuery = usePricingCatalogQuery();
  const authQuery = useAuthQuery();
  const isLoggedIn = !!authQuery.data;
  const pricingData = pricingQuery.data;
  // Embeddings, moderation and decisions models sit in the catalog but answer
  // no chat completion; the gateway marks those chat false.
  const models = (props.models ?? pricingData?.models ?? []).map(
    withResolvedVendor,
  );
  const modelsByType = groupModelsByType(models);
  const statusMap = useModelStatusMap();

  const customProvidersQuery = useCustomProvidersQuery();
  const customProviders = customProvidersQuery.data ?? [];

  const selected = models.find((m) => m.model_name === props.value);
  const selectedCustom = props.value ? parseCustomModelId(props.value) : null;
  const selectedCustomProvider = selectedCustom
    ? customProviders.find((p) => p.id === selectedCustom.providerId)
    : undefined;
  const selectedCustomLabel = selectedCustom
    ? ((selectedCustomProvider?.models ?? []).find(
        (m) => m.key === selectedCustom.modelKey,
      )?.label ?? selectedCustom.modelKey)
    : null;
  const triggerLabel = selectedCustomProvider
    ? `${selectedCustomProvider.name} / ${selectedCustomLabel}`
    : props.value || t("CHAT.MODEL.SELECT");
  const selectedUnavailable =
    !!props.value && !selected && !selectedCustom && pricingQuery.isSuccess;

  const groups = useModelGroupPin(
    selected ? props.value : null,
    props.group === AUTO_GROUP ? null : props.group,
    () => props.onGroupChange(null),
  );

  function pickModel(id: string) {
    props.onChange(id);
    setRecentModels(
      [id, ...recentModels.filter((model) => model !== id)].slice(0, 5),
    );
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setTypeFilter(null);
      }}
    >
      {/* v2.5 item 5: the active model label anchors the /chat header's
          top-left, text-sm in full ink (it was text-xs). */}
      <PopoverTrigger
        data-testid="model-selector-trigger"
        data-model={props.value || undefined}
        title={
          !selected
            ? undefined
            : isUsageTiered(selected)
              ? t("MODELS.PRICE.TIERED")
              : `${formatPriceCompact(selected.input_price)} / ${formatPriceCompact(selected.output_price)} / M`
        }
        className="border-input bg-background ring-offset-background hover:bg-accent hover:text-accent-foreground text-foreground flex h-8 w-full items-center justify-between rounded-md border px-3 text-sm font-medium"
      >
        <div className="flex items-center gap-2 truncate">
          {selected && <VendorIcon vendor={selected.vendor} size={14} />}
          {selectedCustomProvider && (
            <Icon name="server" className="h-3.5 w-3.5 shrink-0" />
          )}
          {selectedUnavailable && (
            <Icon
              name="circle-help"
              className="text-muted-foreground h-3.5 w-3.5 shrink-0"
            />
          )}
          <span className="truncate font-mono">{triggerLabel}</span>
          {props.bestDeal?.active && (
            <span className="shrink-0 rounded bg-amber-500/15 px-1 py-0.5 text-[10px] leading-none font-medium text-amber-700 dark:text-amber-300">
              {t("CHAT.BEST_DEAL.BADGE")}
            </span>
          )}
          {selected?.is_free && (
            <FreeBadge label={t("CHAT.MODEL.FREE_BADGE")} />
          )}
          <OwnPurposeBadge ownPurpose={selected?.own_purpose} />
        </div>
        <Icon
          name="chevrons-up-down"
          className="text-muted-foreground ml-2 h-3.5 w-3.5 shrink-0"
        />
      </PopoverTrigger>
      <PopoverContent
        className="w-[calc(100vw-1rem)] p-0 sm:w-[34rem]"
        side="top"
        align="end"
      >
        {!isLoggedIn && !props.models && (
          <LoginLink className="block border-b px-3 py-3 text-sm font-medium">
            {t("CHAT.MODEL.LOGIN_ALL")}
          </LoginLink>
        )}
        <Command label={t("CHAT.MODEL.SELECT")}>
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder={t("CHAT.MODEL.SEARCH")}
            className="h-8 text-xs"
          />
          {modelsByType.length > 1 && (
            <TypeFilterBadges
              tags={modelsByType.map(({ tag }) => tag)}
              typeFilter={typeFilter}
              onFilterChange={setTypeFilter}
            />
          )}
          <CommandList aria-label={t("CHAT.MODEL.SELECT")}>
            <CommandEmpty>{t("CHAT.MODEL.NO_RESULTS")}</CommandEmpty>
            {customProviders.length > 0 && (
              <CustomProviderItems
                providers={customProviders}
                typeFilter={typeFilter}
                value={props.value}
                onPick={pickModel}
              />
            )}
            {!props.models &&
              !search &&
              (
                [
                  [
                    "CHAT.MODEL.RECENT",
                    recentModels.flatMap((id) =>
                      models.filter((model) => model.model_name === id),
                    ),
                  ],
                  [
                    "CHAT.MODEL.RECOMMENDED",
                    models
                      .filter(
                        (model) =>
                          model.online &&
                          model.chat &&
                          !model.own_purpose?.trains_or_retains,
                      )
                      .slice(0, 3),
                  ],
                ] as const
              ).map(
                ([label, items]) =>
                  items.length > 0 && (
                    <CommandGroup key={label} heading={t(label)}>
                      {items.map((model) => (
                        <CatalogModelItem
                          key={model.model_name}
                          section={label}
                          model={model}
                          checked={model.model_name === props.value}
                          disabled={!isLoggedIn && !model.is_free}
                          status={statusMap.get(model.model_name)}
                          onPick={() => pickModel(model.model_name)}
                        />
                      ))}
                    </CommandGroup>
                  ),
              )}
            {[...new Set(models.map((model) => model.vendor))].map((vendor) => (
              <CommandGroup
                key={vendor}
                heading={
                  /^(other|unknown)$/i.test(vendor)
                    ? t("DASHBOARD.OTHER")
                    : vendor
                }
              >
                {models
                  .filter(
                    (model) =>
                      model.vendor === vendor &&
                      (!typeFilter ||
                        groupModelsByType([model])[0]?.tag === typeFilter),
                  )
                  .map((model) => (
                    <CatalogModelItem
                      key={model.model_name}
                      model={model}
                      checked={model.model_name === props.value}
                      disabled={!isLoggedIn && !model.is_free && !props.models}
                      status={statusMap.get(model.model_name)}
                      onPick={() => pickModel(model.model_name)}
                    />
                  ))}
              </CommandGroup>
            ))}
          </CommandList>
          {props.bestDeal && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                props.bestDeal?.onOpen();
              }}
              className="hover:bg-accent flex w-full items-center gap-2 border-t px-3 py-2 text-left text-xs"
            >
              <Icon name="trending-down" className="size-3.5 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">
                  {t("CHAT.BEST_DEAL.TITLE")}
                </span>
                <span className="text-muted-foreground block">
                  {t("CHAT.BEST_DEAL.MENU_HINT")}
                </span>
              </span>
              {props.bestDeal.active && (
                <Icon name="check" className="size-3.5 shrink-0" />
              )}
            </button>
          )}
          {isLoggedIn && groups.groupEntries.length > 0 && !selectedCustom && (
            <GroupSubmenu
              value={props.value}
              group={props.group}
              onGroupChange={props.onGroupChange}
              groupEntries={groups.groupEntries}
              enableGroups={groups.enableGroups}
              groupProviders={groups.groupProviders}
              usableGroup={groups.usableGroup}
            />
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export { ModelPicker as ModelSelector };
