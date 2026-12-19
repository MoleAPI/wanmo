import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { discountLimitAnalyticsBand, trackEvent } from "@/lib/analytics";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { FormControl, FormField, FormItem } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import {
  formatClientRestrictionLabels,
  groupDisplayLabel,
} from "@/lib/api/pricing";
import {
  bandFromSlider,
  bandMatchStatus,
  bandNeedsPremiumTrack,
  clampToListPrice,
  discountReadout,
  DISCOUNT_PREMIUM_MAX,
  DISCOUNT_STEP,
  DISCOUNT_TRACK_MAX,
  DISCOUNT_TRACK_MIN,
  hasDiscountLimit,
  lanesInBand,
  toggleDiscountLimit,
  toggleRangeMode,
  type RatioBand,
} from "@/lib/api/discount-rate";
import { cn } from "@/lib/utils";
import type { PricingVendorModel } from "@/openapi";
import type {
  GroupClientRestrictions,
  GroupDataPolicy,
  UserGroup,
} from "@/lib/validation/data-policy";
import { GroupClientRestrictionBadge } from "@/components/elements/model/group-client-restriction";
import { GroupDataPolicyBadges } from "@/components/elements/model/group-data-policy";
import { CheckIcon, MinusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Control } from "react-hook-form";
import type { TokenFormSchema, TokenPinEntry } from "@/lib/validation/token";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { SortableList } from "@/components/elements/dnd/sortable-list";

const GROUP_SEARCH_THRESHOLD = 8;
const MODEL_ROW_PX = 33;
const LIST_VIEWPORT_PX = 288;

export type GroupMapping = Record<string, TokenPinEntry>;

const EMPTY_ENTRY: TokenPinEntry = { groups: [] };

/**
 * Parses stored group_mapping JSON into the entry shape. Unknown input is a
 * runtime value, not a trusted type, so every field is checked rather than
 * asserted. The legacy array form is still accepted here because a key edited
 * before the gateway migration runs would otherwise lose its pins silently.
 */
export function normalizeGroupMapping(raw: unknown): GroupMapping {
  if (typeof raw !== "object" || raw === null) return {};
  const out: GroupMapping = {};
  for (const [model, value] of Object.entries(raw)) {
    if (Array.isArray(value)) {
      out[model] = { groups: value.filter((g) => typeof g === "string") };
      continue;
    }
    if (typeof value !== "object" || value === null) continue;
    const entry: Record<string, unknown> = { ...value };
    const groups = Array.isArray(entry.groups)
      ? entry.groups.filter((g): g is string => typeof g === "string")
      : [];
    const exclude = Array.isArray(entry.exclude)
      ? [
          ...new Set(
            entry.exclude.filter((g): g is string => typeof g === "string"),
          ),
        ]
      : [];
    const min =
      typeof entry.min === "number"
        ? entry.min
        : typeof entry.min_ratio === "number"
          ? entry.min_ratio
          : undefined;
    const max =
      typeof entry.max === "number"
        ? entry.max
        : typeof entry.max_ratio === "number"
          ? entry.max_ratio
          : undefined;
    out[model] = {
      groups,
      min,
      max,
      auto: entry.auto === true ? true : undefined,
      order: entry.order === "custom" ? "custom" : undefined,
      exclude: exclude.length > 0 ? exclude : undefined,
    };
  }
  return out;
}

function entryOf(mapping: GroupMapping, model: string): TokenPinEntry {
  return mapping[model] ?? EMPTY_ENTRY;
}

function blockedOf(entry: TokenPinEntry): string[] {
  return entry.exclude ?? [];
}

// undefined rather than [] so an entry that blocks nothing serializes without the key.
function withoutGroup(groups: string[], group: string): string[] | undefined {
  const next = groups.filter((g) => g !== group);
  return next.length > 0 ? next : undefined;
}

function entryIsEmpty(entry: TokenPinEntry): boolean {
  return (
    entry.groups.length === 0 &&
    entry.min === undefined &&
    entry.max === undefined &&
    !entry.auto &&
    blockedOf(entry).length === 0
  );
}

function entryOverrides(entry: TokenPinEntry): boolean {
  return (
    !entry.auto &&
    (entry.groups.length > 0 ||
      entry.min !== undefined ||
      entry.max !== undefined)
  );
}

type TokenGroupMappingProps = {
  control: Control<TokenFormSchema>;
  mapping: GroupMapping;
  groups: Record<string, UserGroup>;
  models: PricingVendorModel[];
  /**
   * Catalogue price per model, which already includes the cheapest enabled
   * group's ratio. A row's rate is this scaled by its ratio over the cheapest.
   */
  prices: Map<string, { input: number; output: number }>;
  clientRestrictions?: GroupClientRestrictions;
};

type GroupOption = {
  group: string;
  provider: string;
  ratio: number | null;
  /** False when every channel behind the group is currently disabled. */
  online: boolean;
  policy?: GroupDataPolicy;
  /**
   * Pinned by this key but absent from the catalogue: the provider left, or is
   * between syncs. Rendered anyway so the owner can untick it -- options come
   * from the live group list, so otherwise the row simply would not exist and
   * the pin could never be removed from the UI.
   */
  missing?: boolean;
};

const DESC_RE = /^(.+?) via (.+?)(?: \((.+)\))?$/;

/**
 * A group label carries the model name the way the group NAME spells it, with
 * dots flattened to dashes, so "claude-sonnet-4.5" arrives as
 * "claude-sonnet-4-5" and never matches the catalogue. No two published models
 * differ only by that, so flattening both sides is unambiguous.
 */
function modelKey(model: string): string {
  return model.toLowerCase().replace(/\./g, "-");
}

// Online first, then cheapest.
function sortOptions(list: GroupOption[]) {
  list.sort(
    (a, b) =>
      Number(b.online) - Number(a.online) ||
      (a.ratio ?? Infinity) - (b.ratio ?? Infinity),
  );
}

/**
 * Indexes the catalogue's groups by model once per groups/models load.
 * Splitting this from ghost pins keeps slider drags O(1) instead of
 * re-parsing 1,000+ groups on every pointer move.
 */
export function buildBaseModelGroupOptions(
  groups: Record<string, UserGroup>,
  models: readonly Pick<PricingVendorModel, "model_name">[],
): Map<string, GroupOption[]> {
  const byModel = new Map<string, GroupOption[]>();
  for (const [group, info] of Object.entries(groups)) {
    if (group === "auto") continue;
    const match =
      typeof info.desc === "string" ? DESC_RE.exec(info.desc) : null;
    if (!match) continue;
    const option: GroupOption = {
      group,
      provider: match[2],
      ratio: typeof info.ratio === "number" ? info.ratio : null,
      online: info.online !== false,
      policy: info,
    };
    const key = modelKey(match[1]);
    const list = byModel.get(key);
    if (list) list.push(option);
    else byModel.set(key, [option]);
  }
  mergeHiddenPreviewLanes(
    byModel,
    new Set(models.map((m) => modelKey(m.model_name))),
  );
  for (const list of byModel.values()) sortOptions(list);
  return byModel;
}

/**
 * Overlay pinned groups that no longer exist in the live catalogue.
 * Returns the base map directly when no ghost pins exist.
 */
export function withGhostModelGroupOptions(
  base: Map<string, GroupOption[]>,
  mapping: GroupMapping,
): Map<string, GroupOption[]> {
  let next: Map<string, GroupOption[]> | null = null;
  for (const [model, entry] of Object.entries(mapping)) {
    const blocked = blockedOf(entry);
    if (entry.groups.length === 0 && blocked.length === 0) continue;
    const key = modelKey(model);
    const list = base.get(key);
    const known = new Set((list ?? []).map((o) => o.group));
    const ghosts = [...new Set([...entry.groups, ...blocked])]
      .filter((group) => !known.has(group))
      .map((group) => ({
        group,
        provider: group,
        ratio: null,
        online: false,
        missing: true,
      }));
    if (ghosts.length === 0) continue;
    if (!next) next = new Map(base);
    const merged = list ? [...list, ...ghosts] : ghosts;
    sortOptions(merged);
    next.set(key, merged);
  }
  return next ?? base;
}

/** Deduplicated union count of pinned groups and online lanes inside the band, excluding blocked lanes. */
export function effectiveLaneCount(
  options: readonly GroupOption[],
  entry: TokenPinEntry,
): number {
  const blocked = new Set(blockedOf(entry));
  const matched = new Set<string>(
    entry.groups.filter((g) => !blocked.has(g)),
  );
  const unblocked =
    blocked.size > 0
      ? options.filter((o) => !blocked.has(o.group))
      : options;
  for (const lane of lanesInBand(unblocked, entry)) matched.add(lane.group);
  return matched.size;
}

/**
 * A lane's label names the model it was published under, so lanes published as
 * a preview id (gemini-3.1-pro-preview) never reached the base name the catalog
 * lists instead, and the picker showed one 3.1 Pro lane out of fifteen. A
 * preview name the catalog hides serves the same lanes as its base name.
 */
function mergeHiddenPreviewLanes(
  byModel: Map<string, GroupOption[]>,
  catalog: Set<string>,
): void {
  for (const [key, options] of [...byModel]) {
    if (!key.includes("-preview") || catalog.has(key)) continue;
    const base = key.replace("-preview", "");
    if (!catalog.has(base)) continue;
    // A pin on the base name was marked missing before the preview lanes
    // joined, so the real lane replaces its ghost here.
    const real = new Set(options.map((o) => o.group));
    const list = (byModel.get(base) ?? []).filter(
      (o) => !(o.missing && real.has(o.group)),
    );
    const known = new Set(list.map((o) => o.group));
    list.push(...options.filter((o) => !known.has(o.group)));
    sortOptions(list);
    byModel.set(base, list);
  }
}

function ratioLabel(ratio: number | null): string {
  return ratio == null ? "" : `${ratio}x`;
}

/** Trailing zeros hide how cheap the cheapest lanes are, so keep 4 decimals. */
function perMillion(value: number): string {
  return `$${value < 1 ? value.toFixed(4) : value.toFixed(2)}`;
}

// The catalogue price already carries the CHEAPEST enabled group's ratio, so a
// row is that price scaled by its ratio over the cheapest, never by its raw
// ratio. Multiplying by the raw ratio applied the cheapest ratio a second time
// and quoted glm-5.3 at $0.2709/$0.8515 against the $0.051/$0.160 actually
// charged, 5.3125x too high. Deriving the scale here rather than reading a 1x
// sticker keeps it correct for markups too: original_* is only populated when
// the cheapest ratio is a discount.
function priceLabel(
  price: { input: number; output: number } | undefined,
  ratio: number | null,
  cheapestRatio: number | null,
): string {
  if (!price || ratio == null || cheapestRatio == null || cheapestRatio <= 0)
    return "";
  const scale = ratio / cheapestRatio;
  return `${perMillion(price.input * scale)} / ${perMillion(price.output * scale)}`;
}

/**
 * Lowest ratio among ONLINE groups, matching the catalogue price's basis: the
 * gateway derives it from the enabled groups only. Counting offline ones here
 * quoted every lane 2.3% low the moment a cheaper group went dark. Falls back
 * to the full list so a model whose groups are all offline still shows a price.
 */
function cheapestOptionRatio(options: GroupOption[]): number | null {
  let online: number | null = null;
  let any: number | null = null;
  for (const o of options) {
    if (o.ratio == null) continue;
    if (any == null || o.ratio < any) any = o.ratio;
    if (o.online && (online == null || o.ratio < online)) online = o.ratio;
  }
  return online ?? any;
}

function CheckBox(props: { checked: boolean }) {
  return (
    <div
      className={cn(
        "border-primary mr-2 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border",
        props.checked
          ? "bg-primary text-primary-foreground"
          : "opacity-50 [&_svg]:invisible",
      )}
    >
      <CheckIcon className="text-primary-foreground! h-4 w-4" />
    </div>
  );
}

function ModelGroupPanel(props: {
  model: string;
  vendor?: string;
  price?: { input: number; output: number };
  options: GroupOption[];
  usableGroup: Record<string, string>;
  clientRestrictions?: GroupClientRestrictions;
  entry: TokenPinEntry;
  onChange: (entry: TokenPinEntry) => void;
  onBack: () => void;
}) {
  const t = useTranslations();
  const [search, setSearch] = useState("");
  const siblingGroups = useMemo(
    () => props.options.map((o) => o.group),
    [props.options],
  );
  // Unfiltered: searching must not change what a lane costs.
  const cheapestRatio = useMemo(
    () => cheapestOptionRatio(props.options),
    [props.options],
  );
  const query = search.trim().toLowerCase();
  const options = useMemo(
    () =>
      query
        ? props.options.filter(
            (o) =>
              o.provider.toLowerCase().includes(query) ||
              o.group.toLowerCase().includes(query) ||
              groupDisplayLabel(o.group, props.model, {
                usableGroup: props.usableGroup,
                siblingGroups,
              })
                .toLowerCase()
                .includes(query) ||
              formatClientRestrictionLabels(
                props.clientRestrictions?.[o.group]?.allowed_clients,
              )
                .join(" ")
                .toLowerCase()
                .includes(query),
          )
        : props.options,
    [
      props.options,
      query,
      props.model,
      props.usableGroup,
      props.clientRestrictions,
      siblingGroups,
    ],
  );
  const selected = props.entry.groups;
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const blocked = blockedOf(props.entry);
  const blockedSet = useMemo(() => new Set(blocked), [blocked]);
  const unblockedOptions = useMemo(
    () =>
      blockedSet.size > 0
        ? props.options.filter((o) => !blockedSet.has(o.group))
        : props.options,
    [props.options, blockedSet],
  );
  // Purely the stored flag. Deriving it from "nothing is configured" made the
  // toggle impossible to switch off: turning it off cleared the flag, the
  // derivation saw an empty entry and turned it straight back on.
  const isAuto = props.entry.auto === true;
  const band: RatioBand = { min: props.entry.min, max: props.entry.max };
  const hasBand = hasDiscountLimit(band);
  const inBandSet = useMemo(
    () =>
      hasBand
        ? new Set(
            lanesInBand(unblockedOptions, {
              min: props.entry.min,
              max: props.entry.max,
            }).map((o) => o.group),
          )
        : null,
    [hasBand, unblockedOptions, props.entry.min, props.entry.max],
  );
  const pinnable = useMemo(
    () => options.filter((o) => !blockedSet.has(o.group)),
    [options, blockedSet],
  );
  const allShownSelected =
    pinnable.length > 0 && pinnable.every((o) => selectedSet.has(o.group));

  // Pinning and blocking exclude each other, so each action clears the other.
  function toggleGroup(group: string) {
    const next = selected.includes(group)
      ? selected.filter((g) => g !== group)
      : [...selected, group];
    props.onChange({
      ...props.entry,
      groups: next,
      exclude: withoutGroup(blocked, group),
      auto: undefined,
    });
  }

  function toggleBlocked(group: string) {
    props.onChange({
      ...props.entry,
      groups: selected.filter((g) => g !== group),
      exclude: blockedSet.has(group)
        ? withoutGroup(blocked, group)
        : [...blocked, group],
    });
  }

  function setBand(next: RatioBand) {
    props.onChange({
      ...props.entry,
      min: next.min,
      max: next.max,
      auto: undefined,
    });
  }

  return (
    <div className="w-full min-w-0">
      <button
        type="button"
        onClick={props.onBack}
        className="hover:bg-accent bg-popover sticky top-0 z-10 flex w-full items-center gap-2 border-b px-3 py-2 text-left"
      >
        <Icon name="arrow-left" className="size-3.5 shrink-0" />
        <VendorIcon vendor={props.vendor ?? props.model} size={14} />
        <span className="min-w-0 flex-1 truncate font-mono text-xs">
          {props.model}
        </span>
      </button>
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <div className="min-w-0">
          <div className="text-xs font-medium">{t("TOKEN.FORM.BAND_AUTO")}</div>
          <div className="text-muted-foreground text-[10px]">
            {t("TOKEN.FORM.BAND_AUTO_HINT")}
          </div>
        </div>
        <Switch
          checked={isAuto}
          onCheckedChange={(checked) =>
            props.onChange({ ...props.entry, auto: checked || undefined })
          }
        />
      </div>
      <DiscountRateLimit
        band={band}
        options={unblockedOptions}
        disabled={isAuto}
        onChange={setBand}
      />
      <Command shouldFilter={false}>
        {props.options.length > GROUP_SEARCH_THRESHOLD && (
          <div className="flex items-center border-b pl-3">
            {/* pl-3 matches the row checkboxes: CommandGroup p-1 + CommandItem px-2 */}
            {/* Scoped to what the search shows, so with a filter active this
                  takes a whole vendor's lanes in one click. */}
            <button
              type="button"
              aria-label={t(
                allShownSelected
                  ? "TOKEN.FORM.GROUP_SELECT_NONE"
                  : "TOKEN.FORM.GROUP_SELECT_ALL",
              )}
              title={t(
                allShownSelected
                  ? "TOKEN.FORM.GROUP_SELECT_NONE"
                  : "TOKEN.FORM.GROUP_SELECT_ALL",
              )}
              onClick={() => {
                const shown = pinnable.map((o) => o.group);
                const next = allShownSelected
                  ? selected.filter((g) => !shown.includes(g))
                  : [...new Set([...selected, ...shown])];
                props.onChange({
                  ...props.entry,
                  groups: next,
                  auto: undefined,
                });
              }}
            >
              <CheckBox checked={allShownSelected} />
            </button>
            {/* The primitive wraps the input in a block div, which in this
                  flex row would shrink to the placeholder's width. */}
            <CommandInput
              placeholder={t("TOKEN.FORM.GROUP_SEARCH_PLACEHOLDER")}
              value={search}
              onValueChange={setSearch}
              wrapperClassName="flex-1 pb-1"
            />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1 border-b px-3 py-1.5 text-[11px]">
          {blocked.length > 0 ? (
            <span className="text-destructive font-medium">
              {t("TOKEN.FORM.GROUP_BLOCKED_COUNT", { count: blocked.length })}
            </span>
          ) : (
            <span className="text-muted-foreground text-[10px]">
              {t("TOKEN.FORM.GROUP_BLOCKED_HINT")}
            </span>
          )}
          {blocked.map((group) => {
            const label = groupDisplayLabel(group, props.model, {
              usableGroup: props.usableGroup,
              siblingGroups,
            });
            return (
              <button
                key={group}
                type="button"
                title={t("TOKEN.FORM.GROUP_UNBLOCK")}
                aria-label={`${t("TOKEN.FORM.GROUP_UNBLOCK")} ${label}`}
                onClick={() => toggleBlocked(group)}
                className="border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20 flex max-w-full items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[10px]"
              >
                <span className="truncate">{label}</span>
                <Icon name="x" className="size-2.5 shrink-0" />
              </button>
            );
          })}
        </div>
        <CommandList className="max-h-60">
          <CommandEmpty>{t("TOKEN.FORM.GROUP_EMPTY")}</CommandEmpty>
          {selected.length < 2 && options.length > 1 && (
            <p className="text-muted-foreground px-3 pt-2 text-[10px]">
              {t("TOKEN.FORM.GROUP_PICK_HINT")}
            </p>
          )}
          <CommandGroup>
            {options.map((option) => {
              const isBlocked = blockedSet.has(option.group);
              const offline = option.online
                ? null
                : t(
                    option.missing
                      ? "TOKEN.FORM.GROUP_MISSING"
                      : "TOKEN.FORM.GROUP_OFFLINE",
                  );
              const price = priceLabel(
                props.price,
                option.ratio,
                cheapestRatio,
              );
              const isPinned = selectedSet.has(option.group);
              const inBand = inBandSet ? inBandSet.has(option.group) : false;
              const excludedByBand = hasBand && !isPinned && !inBand;
              const label = groupDisplayLabel(option.group, props.model, {
                usableGroup: props.usableGroup,
                siblingGroups,
              });
              return (
                <CommandItem
                  key={option.group}
                  value={option.group}
                  onSelect={() => toggleGroup(option.group)}
                  className={cn(
                    "min-w-0 [&>svg]:hidden",
                    isBlocked && "bg-destructive/5",
                    inBand && !isAuto && !isBlocked && "bg-(--mx-soft)/40",
                  )}
                >
                  <span
                    className={cn(
                      "flex min-w-0 flex-1 items-center",
                      (!option.online ||
                        excludedByBand ||
                        isAuto ||
                        isBlocked) &&
                        "opacity-50",
                    )}
                  >
                    <CheckBox checked={isPinned} />
                    {/* Same taxonomy as the chat model drawer's UptimeDot:
                        destructive = nothing behind it is serving right now. */}
                    <span
                      className={cn(
                        "mr-1.5 h-2 w-2 shrink-0 rounded-full",
                        option.online ? "bg-success" : "bg-destructive",
                      )}
                      title={offline ?? undefined}
                    />
                    {/* Badges sit under the name: beside it they ate the width
                        on phones and cut every name to its first two letters. */}
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span
                        className={cn(
                          "font-mono text-xs break-all",
                          isBlocked && "line-through",
                        )}
                        title={offline ?? undefined}
                      >
                        {label}
                      </span>
                      {!option.missing && (
                        <span className="flex flex-wrap items-center gap-1">
                          <GroupDataPolicyBadges policy={option.policy} />
                          <GroupClientRestrictionBadge
                            restriction={
                              props.clientRestrictions?.[option.group]
                            }
                          />
                        </span>
                      )}
                    </span>
                    <span className="text-muted-foreground ml-auto shrink-0 pl-2 text-right font-mono text-[11px] leading-tight whitespace-nowrap">
                      <span className="block">
                        {option.missing
                          ? t("TOKEN.FORM.GROUP_MISSING_SHORT")
                          : ratioLabel(option.ratio)}
                      </span>
                      {price && (
                        <span className="block opacity-70">{price}</span>
                      )}
                    </span>
                  </span>
                  {/* Blocks apply on auto too, so this stays undimmed. */}
                  <button
                    type="button"
                    aria-pressed={isBlocked}
                    aria-label={`${t(
                      isBlocked
                        ? "TOKEN.FORM.GROUP_UNBLOCK"
                        : "TOKEN.FORM.GROUP_BLOCK",
                    )} ${label}`}
                    title={t(
                      isBlocked
                        ? "TOKEN.FORM.GROUP_UNBLOCK"
                        : "TOKEN.FORM.GROUP_BLOCK",
                    )}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleBlocked(option.group);
                    }}
                    className={cn(
                      "ml-1 flex size-5 shrink-0 items-center justify-center rounded-full border",
                      isBlocked
                        ? "border-destructive bg-destructive text-white"
                        : "text-muted-foreground hover:border-destructive hover:text-destructive",
                    )}
                  >
                    <MinusIcon
                      className={cn("size-3!", isBlocked && "text-white!")}
                    />
                  </button>
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </Command>
      {(selected.length > 0 || hasBand) && (
        <FailoverOrder
          model={props.model}
          options={props.options}
          usableGroup={props.usableGroup}
          clientRestrictions={props.clientRestrictions}
          siblingGroups={siblingGroups}
          entry={props.entry}
          disabled={isAuto}
          onChange={props.onChange}
        />
      )}
    </div>
  );
}

/**
 * The per-model discount-rate limit. Off = unlimited, the router picks the best
 * lane. On = only lanes priced at or under the cap (or inside the range) are
 * used. Reads and writes the entry's existing min / max ratio, so keys saved by
 * the old price-band presets keep their exact bounds until the user moves it.
 */
function DiscountRateLimit(props: {
  band: RatioBand;
  options: GroupOption[];
  disabled: boolean;
  onChange: (band: RatioBand) => void;
}) {
  const t = useTranslations();
  const { band } = props;
  const on = hasDiscountLimit(band);
  // A floor under 0.01 only kept free (0x) lanes out, so it reads as a cap.
  const rangeMode = (band.min ?? 0) >= 0.01;
  const [premiumOpen, setPremiumOpen] = useState(false);
  const premium = premiumOpen || bandNeedsPremiumTrack(band);
  const trackMax = premium ? DISCOUNT_PREMIUM_MAX : DISCOUNT_TRACK_MAX;
  const clamp = (v: number) =>
    Math.min(Math.max(v, DISCOUNT_TRACK_MIN), trackMax);
  const sliderValue = rangeMode
    ? [clamp(band.min ?? DISCOUNT_TRACK_MIN), clamp(band.max ?? trackMax)]
    : [clamp(band.max ?? trackMax)];
  const readout = discountReadout(band);
  const status = bandMatchStatus(props.options, band);

  const commit = (next: RatioBand) => {
    trackEvent("price_band_preset_select", {
      band: discountLimitAnalyticsBand(next),
    });
    props.onChange(next);
  };

  return (
    <div className={cn("border-b px-3 py-2", props.disabled && "opacity-50")}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-medium">
            {t("TOKEN.FORM.DISCOUNT.TITLE")}
          </div>
          <div className="text-muted-foreground text-[10px]">
            {t(
              on
                ? "TOKEN.FORM.DISCOUNT.HINT_ON"
                : "TOKEN.FORM.DISCOUNT.HINT_OFF",
            )}
          </div>
        </div>
        <Switch
          checked={on}
          aria-label={t("TOKEN.FORM.DISCOUNT.TITLE")}
          onCheckedChange={(checked) =>
            commit(toggleDiscountLimit(band, checked))
          }
        />
      </div>
      {on && (
        <div className="mt-2 space-y-2">
          {readout && (
            <p className="text-foreground font-mono text-xs font-semibold">
              {t(readout.key, readout.values)}
            </p>
          )}
          <Slider
            min={DISCOUNT_TRACK_MIN}
            max={trackMax}
            step={DISCOUNT_STEP}
            value={sliderValue}
            aria-label={t("TOKEN.FORM.DISCOUNT.TITLE")}
            onValueChange={(value) =>
              props.onChange(
                bandFromSlider(
                  band,
                  Array.isArray(value) ? value : [value],
                  rangeMode,
                ),
              )
            }
            onValueCommitted={() =>
              trackEvent("price_band_preset_select", {
                band: discountLimitAnalyticsBand(band),
              })
            }
          />
          <div className="text-muted-foreground flex justify-between font-mono text-[10px]">
            <span>{`${DISCOUNT_TRACK_MIN.toFixed(2)}x`}</span>
            <span>{`${trackMax.toFixed(2)}x`}</span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <label className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-[11px] leading-tight">
              <Switch
                checked={rangeMode}
                onCheckedChange={(checked) =>
                  commit(toggleRangeMode(band, checked))
                }
              />
              <span className="min-w-0 break-words">
                {t("TOKEN.FORM.DISCOUNT.RANGE_MODE")}
              </span>
            </label>
            <label className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-[11px] leading-tight">
              <Switch
                checked={premium}
                onCheckedChange={(checked) => {
                  setPremiumOpen(checked);
                  if (!checked) commit(clampToListPrice(band));
                }}
              />
              <span className="min-w-0 break-words">
                {t("TOKEN.FORM.DISCOUNT.PREMIUM")}
              </span>
            </label>
          </div>
          {status &&
            (status.blocked ? (
              <p
                role="alert"
                className="flex items-start gap-1.5 rounded-[2px] bg-(--wm-warn-bg) px-2 py-1.5 text-[11px] text-(--wm-warn)"
              >
                <Icon
                  name="triangle-alert"
                  className="mt-0.5 size-3 shrink-0"
                />
                {t("TOKEN.FORM.DISCOUNT.NO_MATCH")}
              </p>
            ) : (
              <p className="text-muted-foreground text-[11px]">
                {t("TOKEN.FORM.DISCOUNT.MATCHES", { count: status.count })}
              </p>
            ))}
        </div>
      )}
    </div>
  );
}

/**
 * The second list: in what order the picked lanes are tried. "Cheapest first"
 * shows the order routing will use, read-only; "My order" makes it draggable
 * and is stored as order: "custom" with groups in that sequence.
 */
function FailoverOrder(props: {
  model: string;
  options: GroupOption[];
  usableGroup: Record<string, string>;
  clientRestrictions?: GroupClientRestrictions;
  siblingGroups: readonly string[];
  entry: TokenPinEntry;
  disabled: boolean;
  onChange: (entry: TokenPinEntry) => void;
}) {
  const t = useTranslations();
  const custom = props.entry.order === "custom";
  const byGroup = new Map(props.options.map((o) => [o.group, o]));
  const ratioOf = (group: string) => byGroup.get(group)?.ratio ?? Infinity;
  const byPrice = (groups: string[]) =>
    [...groups].sort((a, b) => ratioOf(a) - ratioOf(b));
  const ordered = custom ? props.entry.groups : byPrice(props.entry.groups);
  const hasBand =
    props.entry.min !== undefined || props.entry.max !== undefined;

  function setCustom(next: boolean) {
    props.onChange({
      ...props.entry,
      // Starting from the order the user already sees keeps the switch a no-op.
      groups: next ? byPrice(props.entry.groups) : props.entry.groups,
      order: next ? "custom" : undefined,
      auto: undefined,
    });
  }

  function remove(group: string) {
    props.onChange({
      ...props.entry,
      groups: props.entry.groups.filter((g) => g !== group),
    });
  }

  const row = (group: string, index: number, handle?: ReactNode) => {
    const option = byGroup.get(group);
    const offline = option && !option.online;
    return (
      <div
        className={cn(
          "bg-background flex items-center gap-1.5 rounded border px-1.5 py-1",
          offline && "opacity-50",
        )}
      >
        <span className="text-muted-foreground w-4 shrink-0 text-right font-mono text-[11px]">
          {index + 1}
        </span>
        {handle}
        <span
          className={cn(
            "h-2 w-2 shrink-0 rounded-full",
            offline ? "bg-destructive" : "bg-success",
          )}
          title={offline ? t("TOKEN.FORM.ORDER_SKIPPED") : undefined}
        />
        <span className="min-w-0 flex-1 truncate font-mono text-xs" title={group}>
          {groupDisplayLabel(group, props.model, {
            usableGroup: props.usableGroup,
            siblingGroups: props.siblingGroups,
          })}
        </span>
        <GroupClientRestrictionBadge
          restriction={props.clientRestrictions?.[group]}
          compact
        />
        <span className="text-muted-foreground shrink-0 font-mono text-[11px]">
          {option?.missing
            ? t("TOKEN.FORM.GROUP_MISSING_SHORT")
            : ratioLabel(option?.ratio ?? null)}
        </span>
        <button
          type="button"
          aria-label={t("TOKEN.FORM.ORDER_REMOVE")}
          title={t("TOKEN.FORM.ORDER_REMOVE")}
          className="text-muted-foreground hover:text-foreground flex size-5 shrink-0 items-center justify-center rounded"
          onClick={() => remove(group)}
        >
          <Icon name="x" className="size-3" />
        </button>
      </div>
    );
  };

  return (
    <div className={cn("border-t px-3 py-2", props.disabled && "opacity-50")}>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium">
          {t("TOKEN.FORM.ORDER_LABEL")}
        </span>
        <div className="border-input flex rounded border p-0.5 text-[11px]">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={custom === value}
              onClick={() => setCustom(value)}
              className={cn(
                "rounded px-2 py-0.5",
                custom === value
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t(value ? "TOKEN.FORM.ORDER_CUSTOM" : "TOKEN.FORM.ORDER_PRICE")}
            </button>
          ))}
        </div>
      </div>
      <p className="text-muted-foreground mb-1.5 text-[10px]">
        {t(
          custom
            ? "TOKEN.FORM.ORDER_CUSTOM_HINT"
            : "TOKEN.FORM.ORDER_PRICE_HINT",
        )}
      </p>
      {ordered.length > 0 &&
        (custom ? (
          <SortableList
            items={ordered.map((group) => ({ id: group }))}
            onReorder={(groups) =>
              props.onChange({ ...props.entry, groups, auto: undefined })
            }
            renderItem={(item, handle) =>
              row(item.id, ordered.indexOf(item.id), handle)
            }
          />
        ) : (
          <ul className="flex flex-col gap-1.5">
            {ordered.map((group, index) => (
              <li key={group} className="list-none">
                {row(group, index)}
              </li>
            ))}
          </ul>
        ))}
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-[10px]">
          {hasBand ? t("TOKEN.FORM.ORDER_BAND_TAIL") : ""}
        </span>
        {custom && ordered.length > 1 && (
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground shrink-0 text-[10px] underline"
            onClick={() =>
              props.onChange({ ...props.entry, groups: byPrice(ordered) })
            }
          >
            {t("TOKEN.FORM.ORDER_SORT_PRICE")}
          </button>
        )}
      </div>
    </div>
  );
}

// Measures a hidden copy: once collapsed to the count, no chips are left to measure.
function OverridePreview(props: {
  models: { name: string; vendor?: string; pinned: number; blocked: number }[];
}) {
  const t = useTranslations();
  const boxRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(true);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const row = rowRef.current;
    if (!box || !row) return;
    const measure = () => setFits(row.offsetWidth <= box.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  const badge = "rounded-sm px-1.5 py-0.5 font-mono text-[10px]";
  const auto = (
    <Badge variant="secondary" className={badge}>
      auto
    </Badge>
  );
  const chips = props.models.map((model) => (
    <Badge key={model.name} variant="secondary" className={cn("gap-1", badge)}>
      {model.vendor && <VendorIcon vendor={model.vendor} size={12} />}
      {model.name}
      {model.pinned > 1 && (
        <span className="opacity-60">({model.pinned})</span>
      )}
      {model.blocked > 0 && (
        <span className="text-destructive">-{model.blocked}</span>
      )}
    </Badge>
  ));

  return (
    <div
      ref={boxRef}
      className="relative flex w-0 flex-1 gap-1 overflow-hidden"
    >
      <div
        ref={rowRef}
        aria-hidden
        className="invisible absolute flex w-max gap-1"
      >
        {auto}
        {chips}
      </div>
      {auto}
      {fits ? (
        chips
      ) : (
        <Badge className={badge}>
          {t("TOKEN.FORM.GROUP_OVERRIDES_COUNT", {
            count: props.models.length,
          })}
        </Badge>
      )}
    </div>
  );
}

export function TokenGroupMapping(props: TokenGroupMappingProps) {
  const t = useTranslations();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("Text");
  const [openModel, setOpenModel] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  // Overridden models sort first; taken once per open, so a row never jumps
  // away under the cursor while its providers are being changed.
  const [orderSnapshot, setOrderSnapshot] = useState<Set<string>>(new Set());

  const usableGroup = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [group, info] of Object.entries(props.groups)) {
      if (info?.desc) map[group] = info.desc;
    }
    return map;
  }, [props.groups]);
  const baseModelGroups = useMemo(
    () => buildBaseModelGroupOptions(props.groups, props.models),
    [props.groups, props.models],
  );
  const modelGroups = useMemo(
    () => withGhostModelGroupOptions(baseModelGroups, props.mapping),
    [baseModelGroups, props.mapping],
  );
  const modelByName = useMemo(
    () => new Map(props.models.map((m) => [m.model_name, m])),
    [props.models],
  );
  const query = search.trim().toLowerCase();

  const overriddenModels = useMemo(
    () =>
      Object.entries(props.mapping)
        .filter(
          ([, entry]) => entryOverrides(entry) || blockedOf(entry).length > 0,
        )
        .map(([model]) => model),
    [props.mapping],
  );

  const overridableModels = useMemo(
    () => props.models.filter((m) => modelGroups.has(modelKey(m.model_name))),
    [props.models, modelGroups],
  );
  const tags = useMemo(() => {
    const TAG_ORDER = ["Text", "Image", "Video"];
    return [...new Set(overridableModels.map((m) => m.tag))].sort((a, b) => {
      const ra = TAG_ORDER.indexOf(a);
      const rb = TAG_ORDER.indexOf(b);
      return (
        (ra === -1 ? TAG_ORDER.length : ra) -
          (rb === -1 ? TAG_ORDER.length : rb) || a.localeCompare(b)
      );
    });
  }, [overridableModels]);

  const activeTag = tags.includes(typeFilter) ? typeFilter : (tags[0] ?? null);

  const visibleModels = useMemo(
    () =>
      overridableModels
        .filter((m) =>
          query
            ? m.model_name.toLowerCase().includes(query)
            : m.tag === activeTag,
        )
        .sort((a, b) => {
          const aOv = orderSnapshot.has(a.model_name);
          const bOv = orderSnapshot.has(b.model_name);
          if (aOv !== bOv) return aOv ? -1 : 1;
          return b.release_ts - a.release_ts;
        }),
    [overridableModels, query, activeTag, orderSnapshot],
  );

  const [scrollTop, setScrollTop] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const startIdx = Math.max(0, Math.floor(scrollTop / MODEL_ROW_PX) - 10);
  const endIdx = Math.min(
    visibleModels.length,
    Math.ceil((scrollTop + LIST_VIEWPORT_PX) / MODEL_ROW_PX) + 10,
  );
  const windowedModels = visibleModels.slice(startIdx, endIdx);
  const openRow = openModel ? modelByName.get(openModel) : undefined;

  return (
    <FormField
      control={props.control}
      name="group_mapping"
      render={({ field }) => {
        function setModelEntry(model: string, entry: TokenPinEntry) {
          const next: GroupMapping = { ...props.mapping };
          if (entryIsEmpty(entry)) delete next[model];
          else next[model] = entry;
          field.onChange(next);
        }

        return (
          <FormItem>
            <Popover
              open={pickerOpen}
              onOpenChange={(open) => {
                setPickerOpen(open);
                setOpenModel(null);
                if (open) setOrderSnapshot(new Set(Object.keys(props.mapping)));
              }}
            >
              <PopoverTrigger
                render={
                  <FormControl>
                    <Button
                      variant="outline"
                      className="h-auto min-h-9 w-full items-center justify-between gap-2 px-2 py-1.5 font-normal"
                    >
                      <OverridePreview
                        models={overriddenModels.map((name) => {
                          const entry = entryOf(props.mapping, name);
                          return {
                            name,
                            vendor: modelByName.get(name)?.vendor,
                            pinned: entry.groups.length,
                            blocked: blockedOf(entry).length,
                          };
                        })}
                      />
                      <Icon
                        name="chevrons-up-down"
                        className="text-muted-foreground h-3.5 w-3.5 shrink-0"
                      />
                    </Button>
                  </FormControl>
                }
              />
              <PopoverContent
                className="max-h-(--available-height) w-[min(calc(100vw-1.5rem),max(var(--anchor-width),21rem))] max-w-[calc(100vw-1.5rem)] overflow-x-hidden overflow-y-auto p-0"
                align="center"
                collisionPadding={12}
                collisionAvoidance={{ align: "shift" }}
              >
                {openRow ? (
                  <ModelGroupPanel
                    model={openRow.model_name}
                    vendor={openRow.vendor}
                    price={props.prices.get(openRow.model_name)}
                    options={
                      modelGroups.get(modelKey(openRow.model_name)) ?? []
                    }
                    usableGroup={usableGroup}
                    clientRestrictions={props.clientRestrictions}
                    entry={entryOf(props.mapping, openRow.model_name)}
                    onChange={(next) => setModelEntry(openRow.model_name, next)}
                    onBack={() => {
                      setOpenModel(null);
                      requestAnimationFrame(() => {
                        if (listRef.current)
                          listRef.current.scrollTop = scrollTop;
                      });
                    }}
                  />
                ) : (
                  <Command shouldFilter={false}>
                    <CommandInput
                      placeholder={t("TOKEN.FORM.GROUP_MODEL_SEARCH")}
                      value={search}
                      onValueChange={setSearch}
                    />
                    {tags.length > 1 && !query && (
                      <div className="flex gap-1 overflow-x-auto border-b px-2 py-1.5">
                        {tags.map((tag) => (
                          <Badge
                            key={tag}
                            variant={activeTag === tag ? "default" : "outline"}
                            className="cursor-pointer text-[10px]"
                            onClick={() => setTypeFilter(tag)}
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {overriddenModels.length > 0 && (
                      <div className="text-muted-foreground flex items-center justify-between border-b px-3 py-1.5 text-[11px]">
                        <span>
                          {t("TOKEN.FORM.GROUP_OVERRIDES_COUNT", {
                            count: overriddenModels.length,
                          })}
                        </span>
                        <button
                          type="button"
                          className="hover:text-foreground underline"
                          onClick={() => field.onChange({})}
                        >
                          {t("TOKEN.FORM.GROUP_CLEAR_ALL")}
                        </button>
                      </div>
                    )}
                    <CommandList
                      ref={listRef}
                      className="max-h-72"
                      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
                    >
                      <CommandEmpty>{t("TOKEN.FORM.GROUP_EMPTY")}</CommandEmpty>
                      <CommandGroup>
                        {startIdx > 0 && (
                          <div
                            aria-hidden
                            style={{ height: startIdx * MODEL_ROW_PX }}
                          />
                        )}
                        {windowedModels.map((model) => {
                          const entry = entryOf(
                            props.mapping,
                            model.model_name,
                          );
                          const options =
                            modelGroups.get(modelKey(model.model_name)) ?? [];
                          const bandOn =
                            entry.min !== undefined || entry.max !== undefined;
                          const overridden = entryOverrides(entry);
                          const cheapest = options.find((o) =>
                            entry.groups.includes(o.group),
                          );
                          const matchedCount = effectiveLaneCount(
                            options,
                            entry,
                          );
                          return (
                            <CommandItem
                              key={model.model_name}
                              value={model.model_name}
                              onSelect={() => setOpenModel(model.model_name)}
                              className={cn(
                                "h-8.25 [&>svg]:hidden",
                                overridden && "border-primary border-l-2",
                              )}
                            >
                              <VendorIcon vendor={model.vendor} size={14} />
                              <span className="min-w-0 flex-1 truncate font-mono text-xs">
                                {model.model_name}
                              </span>
                              {model.is_free && (
                                <span className="shrink-0 rounded bg-emerald-500/15 px-1 py-0.5 text-[10px] leading-none font-medium text-emerald-700 dark:text-emerald-300">
                                  {t("CHAT.MODEL.FREE_BADGE")}
                                </span>
                              )}
                              {blockedOf(entry).length > 0 && (
                                <span
                                  className="border-destructive/40 bg-destructive/10 text-destructive ml-2 flex shrink-0 items-center gap-0.5 rounded-sm border px-1 py-0.5 font-mono text-[10px] leading-none"
                                  title={t("TOKEN.FORM.GROUP_BLOCKED_COUNT", {
                                    count: blockedOf(entry).length,
                                  })}
                                >
                                  <MinusIcon className="size-2.5!" />
                                  {blockedOf(entry).length}
                                </span>
                              )}
                              {overridden ? (
                                <Badge className="ml-2 shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[10px]">
                                  {matchedCount}
                                  {bandOn && " ~"}
                                  {!bandOn &&
                                    cheapest?.ratio != null &&
                                    ` ${ratioLabel(cheapest.ratio)}`}
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="text-muted-foreground ml-2 shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[10px]"
                                >
                                  auto
                                </Badge>
                              )}
                              <span className="ml-1 flex shrink-0">
                                <Icon
                                  name="chevron-right"
                                  className="text-muted-foreground h-3.5 w-3.5"
                                />
                              </span>
                            </CommandItem>
                          );
                        })}
                        {endIdx < visibleModels.length && (
                          <div
                            aria-hidden
                            style={{
                              height:
                                (visibleModels.length - endIdx) * MODEL_ROW_PX,
                            }}
                          />
                        )}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                )}
              </PopoverContent>
            </Popover>
          </FormItem>
        );
      }}
    />
  );
}
