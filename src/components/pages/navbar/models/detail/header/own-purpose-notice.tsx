"use client";

import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import type { GroupDataPolicy } from "@/openapi";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

/** Providers recorded as using inputs just to answer ("none"): the gateway
 *  keeps routing to them once the user objects. */
export function answerOnlyProviders(
  groupProviders: Record<string, GroupDataPolicy>,
): number {
  return Object.values(groupProviders).filter((p) => p.prompts === "none")
    .length;
}

/**
 * Critic v2 P1-3: one restrained bar under the hero, closed by default. The
 * risk label and an explicit "View risk details" toggle are all that render
 * until the visitor asks; the full text, what an objection does, the consent
 * controls and the privacy policy only mount once it is open.
 */
export function OwnPurposeNotice(props: {
  model: string;
  groupProviders: Record<string, GroupDataPolicy>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <OwnPurposeNoticeView
      model={props.model}
      answerOnly={answerOnlyProviders(props.groupProviders)}
      open={open}
      onToggle={() => setOpen((v) => !v)}
    />
  );
}

export function OwnPurposeNoticeView(props: {
  model: string;
  answerOnly: number;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations();
  const panelId = useId();
  return (
    <div className="border-border bg-card mt-6 max-w-2xl rounded-lg border text-sm">
      <div className="flex min-h-11 items-center gap-2 px-4 py-1.5">
        <Icon
          name="brain"
          className="size-4 shrink-0 text-(--wm-warn)"
          aria-hidden
        />
        <span className="text-foreground min-w-0 flex-1 truncate font-medium">
          {t("MODEL_PAGE.OWN_PURPOSE_TITLE")}
        </span>
        <button
          type="button"
          aria-expanded={props.open}
          aria-controls={panelId}
          onClick={props.onToggle}
          className="text-muted-foreground hover:text-foreground inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent)"
        >
          {props.open
            ? t("MODEL_PAGE.OWN_PURPOSE_COLLAPSE")
            : t("MODEL_PAGE.OWN_PURPOSE_EXPAND")}
          <Icon
            name="chevron-down"
            className={
              props.open
                ? "size-4 rotate-180 transition-transform"
                : "size-4 transition-transform"
            }
          />
        </button>
      </div>
      {props.open && (
        <div
          id={panelId}
          className="border-border space-y-2 border-t px-4 py-3"
        >
          <p className="text-(--wm-text-secondary)">
            {t("MODEL_PAGE.OWN_PURPOSE_BODY")}
          </p>
          <p className="text-foreground">
            {props.answerOnly > 0
              ? t("MODEL_PAGE.OWN_PURPOSE_OBJECT_OK", {
                  count: props.answerOnly,
                })
              : t("MODEL_PAGE.OWN_PURPOSE_OBJECT_BLOCKED")}
          </p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <Link
              href={{ pathname: "/consents", query: { model: props.model } }}
              className="matrix-link inline-flex items-center gap-1.5 font-medium"
            >
              {t("SIDEBAR.CONSENTS")}
            </Link>
            <Link
              href="/privacy"
              className="matrix-link inline-flex items-center gap-1.5 font-medium"
            >
              {t("CONSENT.PRIVACY_LINK")}
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
