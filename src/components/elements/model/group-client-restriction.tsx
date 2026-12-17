"use client";

import { Icon } from "@/components/ui/icon";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatClientRestrictionLabels } from "@/lib/api/pricing";
import { cn } from "@/lib/utils";
import type { GroupClientRestriction } from "@/lib/validation/data-policy";
import { useTranslations } from "next-intl";

/**
 * Compact badge indicating that a lane only accepts specific official clients
 * (e.g. Claude Code, Codex, Gemini CLI). Auto routing skips it for other
 * callers; explicit pinning returns 403.
 */
export function GroupClientRestrictionBadge(props: {
  restriction: GroupClientRestriction | undefined;
  compact?: boolean;
  className?: string;
}) {
  const t = useTranslations();
  const labels = formatClientRestrictionLabels(
    props.restriction?.allowed_clients,
  );
  if (labels.length === 0) return null;

  const clients = labels.join(" / ");
  const tooltip = t(
    props.restriction?.require_stream
      ? "MODELS.CLIENT_RESTRICTION.TOOLTIP_STREAM"
      : "MODELS.CLIENT_RESTRICTION.TOOLTIP",
    { clients },
  );

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            role="note"
            aria-label={tooltip}
            className={cn(
              "inline-flex max-w-full shrink-0 cursor-help items-center rounded-sm border border-amber-500/40 bg-amber-500/10 font-mono text-[10px] leading-none font-medium whitespace-nowrap text-amber-700 dark:text-amber-300",
              props.compact ? "gap-0.5 px-1 py-0.5" : "gap-1 px-1.5 py-0.5",
              props.className,
            )}
          />
        }
      >
        <Icon name="terminal" aria-hidden className="size-2.5! shrink-0" />
        <span>{clients}</span>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{tooltip}</TooltipContent>
    </Tooltip>
  );
}
