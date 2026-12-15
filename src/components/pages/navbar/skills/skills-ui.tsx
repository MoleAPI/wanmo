import { Icon } from "@/components/ui/icon";
import type { TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";
import {
  SKILL_PERMISSION_META,
  SKILL_VERIFICATION_META,
  type SkillClientStatus,
  type SkillLocale,
  type SkillPermission,
  type SkillVerificationStatus,
} from "@/lib/ecosystem/skills-registry";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { PILL } from "./skills-style";

/*
 * Badges every Skill Hub surface shares. A badge always carries its words:
 * the colour and the icon only repeat them.
 */

type Tone = "neutral" | "ok" | "warn" | "accent";

const TONE: Record<Tone, string> = {
  neutral: "border-border text-(--wm-text-secondary)",
  ok: "border-(--wm-ok) text-(--wm-ok)",
  warn: "border-(--wm-warn) text-(--wm-warn)",
  accent: "border-(--mx-accent) text-(--mx-ink)",
};

export function Pill(props: {
  icon?: IconName;
  tone?: Tone;
  mono?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        PILL,
        TONE[props.tone ?? "neutral"],
        props.mono && "font-mono",
        props.className,
      )}
    >
      {props.icon && (
        <Icon name={props.icon} className="size-3.5" aria-hidden />
      )}
      {props.children}
    </span>
  );
}

const VERIFICATION_TONE: Record<SkillVerificationStatus, Tone> = {
  "source-official": "ok",
  "open-source-reviewed": "accent",
  "client-unverified": "warn",
};

/** `Source official`, `Open-source reviewed` or `Client unverified`. */
export function VerificationBadge(props: {
  status: SkillVerificationStatus;
  locale: SkillLocale;
}) {
  const meta = SKILL_VERIFICATION_META[props.status];
  return (
    <Pill icon={meta.icon} tone={VERIFICATION_TONE[props.status]}>
      {meta.label[props.locale]}
    </Pill>
  );
}

/** The SPDX identifier, as written in the registry. */
export function LicenseBadge(props: { spdx: string }) {
  return (
    <Pill icon="scroll-text" mono>
      {props.spdx}
    </Pill>
  );
}

export function PermissionBadge(props: {
  permission: SkillPermission;
  locale: SkillLocale;
}) {
  const meta = SKILL_PERMISSION_META[props.permission];
  return (
    <Pill
      icon={meta.icon}
      tone={props.permission === "paid-generation" ? "warn" : "neutral"}
    >
      {meta.label[props.locale]}
    </Pill>
  );
}

export const CLIENT_STATUS_LABEL: Record<SkillClientStatus, TranslationKey> = {
  reviewed: "SKILLS.CLIENT_REVIEWED",
  unverified: "SKILLS.CLIENT_UNVERIFIED",
};
