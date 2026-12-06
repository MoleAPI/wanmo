import { Pill } from "@/components/pages/navbar/skills/skills-ui";
import {
  MCP_INTEGRATION_META,
  MCP_PERMISSION_META,
  MCP_RUNTIME_META,
  MCP_TRANSPORT_META,
  type McpIntegrationLevel,
  type McpLocale,
  type McpPermission,
  type McpRuntimeLocation,
  type McpTransport,
  type WanmoMcpToolAccess,
} from "@/lib/ecosystem/mcp-registry";
import { useTranslations } from "next-intl";

/*
 * Badges every MCP surface shares. Two of them draw the line between the
 * tracks: `OfficialBadge` appears only on Wanmo's own server, and
 * `CommunityBadge` on every third-party one. A badge always carries its
 * words; the colour and the icon only repeat them.
 */

/** Wanmo's own server. Never rendered for a registry (third-party) entry. */
export function OfficialBadge() {
  const t = useTranslations();
  return (
    <Pill icon="shield-check" tone="accent">
      <span data-track="official">{t("MCP.OFFICIAL")}</span>
    </Pill>
  );
}

/** A third-party open-source server. */
export function CommunityBadge() {
  const t = useTranslations();
  return (
    <Pill icon="users">
      <span data-track="community">{t("MCP.COMMUNITY")}</span>
    </Pill>
  );
}

/** Specified, not connectable yet. */
export function PreviewBadge() {
  const t = useTranslations();
  return (
    <Pill icon="circle-dashed" tone="warn">
      <span data-status="preview">{t("MCP.PREVIEW")}</span>
    </Pill>
  );
}

/** The block next to a preview that a reader can run now. */
export function WorksTodayBadge() {
  const t = useTranslations();
  return (
    <Pill icon="circle-check" tone="ok">
      {t("MCP.WORKS_TODAY")}
    </Pill>
  );
}

export function AccessBadge(props: { access: WanmoMcpToolAccess }) {
  const t = useTranslations();
  return props.access === "read-only" ? (
    <Pill icon="eye" tone="ok">
      <span data-access="read-only">{t("MCP.ACCESS_READ")}</span>
    </Pill>
  ) : (
    <Pill icon="wallet" tone="warn">
      <span data-access="paid-write">{t("MCP.ACCESS_PAID")}</span>
    </Pill>
  );
}

const LEVEL_TONE: Record<McpIntegrationLevel, "ok" | "accent" | "neutral"> = {
  direct: "ok",
  companion: "accent",
  unsupported: "neutral",
};

export function LevelBadge(props: {
  level: McpIntegrationLevel;
  locale: McpLocale;
}) {
  const meta = MCP_INTEGRATION_META[props.level];
  return (
    <Pill icon={meta.icon} tone={LEVEL_TONE[props.level]}>
      <span data-level={props.level}>{meta.label[props.locale]}</span>
    </Pill>
  );
}

export function TransportBadge(props: {
  transport: McpTransport;
  locale: McpLocale;
}) {
  const meta = MCP_TRANSPORT_META[props.transport];
  return (
    <Pill icon={meta.icon} mono>
      {meta.label[props.locale]}
    </Pill>
  );
}

export function RuntimeBadge(props: {
  runtime: McpRuntimeLocation;
  locale: McpLocale;
}) {
  const meta = MCP_RUNTIME_META[props.runtime];
  return <Pill icon={meta.icon}>{meta.label[props.locale]}</Pill>;
}

export function McpPermissionBadge(props: {
  permission: McpPermission;
  locale: McpLocale;
}) {
  const meta = MCP_PERMISSION_META[props.permission];
  return (
    <Pill icon={meta.icon} tone={meta.caution ? "warn" : "neutral"}>
      {meta.label[props.locale]}
    </Pill>
  );
}
