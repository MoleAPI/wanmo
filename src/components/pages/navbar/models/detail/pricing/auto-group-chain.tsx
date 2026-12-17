"use client";

import { GroupClientRestrictionBadge } from "@/components/elements/model/group-client-restriction";
import { formatRatio } from "@/lib/api/discount-rate";
import { groupDisplayLabel } from "@/lib/api/pricing";
import { cn } from "@/lib/utils";
import type { GroupClientRestrictions } from "@/lib/validation/data-policy";
import { useTranslations } from "next-intl";

const MAX_VISIBLE_CHAIN = 6;

type Props = {
  enableGroups: string[];
  autoGroups: string[];
  groupRatioMap?: Record<string, number>;
  usableGroup?: Record<string, string>;
  groupClientRestrictions?: GroupClientRestrictions;
  modelName?: string;
  className?: string;
};

export function AutoGroupChain(props: Props) {
  const t = useTranslations();
  const enabled = new Set(props.enableGroups);
  const ratios = props.groupRatioMap;
  const chain = props.autoGroups.filter((g) => enabled.has(g));
  if (ratios)
    chain.sort((a, b) => (ratios[a] ?? Infinity) - (ratios[b] ?? Infinity));

  if (chain.length === 0) return null;

  const visible = chain.slice(0, MAX_VISIBLE_CHAIN);
  const overflow = chain.length - visible.length;

  return (
    <div
      className={cn(
        "text-muted-foreground flex flex-wrap items-center gap-1",
        props.className,
      )}
    >
      <span className="text-xs">{t("MODELS.DETAIL.AUTO_CHAIN")}</span>
      {visible.map((group, idx) => {
        const ratio = ratios?.[group];
        const label = groupDisplayLabel(group, props.modelName ?? null, {
          usableGroup: props.usableGroup,
          siblingGroups: props.enableGroups,
        });
        return (
          <span key={group} className="flex items-center gap-1">
            <span
              title={group}
              className="inline-flex flex-wrap items-center gap-1 rounded bg-(--mx-soft) px-1.5 py-0.5 font-mono text-xs text-(--mx-accent) tabular-nums"
            >
              <span>{label}</span>
              {ratio != null && (
                <span className="opacity-75">{formatRatio(ratio)}x</span>
              )}
              <GroupClientRestrictionBadge
                restriction={props.groupClientRestrictions?.[group]}
                compact
              />
            </span>
            {(idx < visible.length - 1 || overflow > 0) && (
              <span className="text-muted-foreground/40 font-mono text-xs">
                {">"}
              </span>
            )}
          </span>
        );
      })}
      {overflow > 0 && (
        <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-xs tabular-nums">
          +{overflow}
        </span>
      )}
    </div>
  );
}
