import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { APP_VALUES, type TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";
import { getTranslations } from "next-intl/server";

type ClientCard = {
  slug:
    | "claude-code"
    | "codex"
    | "cursor"
    | "cherry-studio"
    | "openclaw"
    | "opencode";
  name: string;
  protocol: string;
  icon: IconName;
  descKey: TranslationKey;
};

// Strictly 6 clients that all have real setup guide pages in setup-guides.ts (no dead links).
const FEATURED_CLIENTS: readonly ClientCard[] = [
  {
    slug: "claude-code",
    name: "Claude Code",
    protocol: "Anthropic /v1/messages",
    icon: "terminal",
    descKey: "HOME.CLIENTS.CLAUDE_CODE_DESC",
  },
  {
    slug: "codex",
    name: "Codex CLI",
    protocol: "OpenAI /v1/responses",
    icon: "code",
    descKey: "HOME.CLIENTS.CODEX_DESC",
  },
  {
    slug: "cursor",
    name: "Cursor",
    protocol: "OpenAI /v1",
    icon: "zap",
    descKey: "HOME.CLIENTS.CURSOR_DESC",
  },
  {
    slug: "cherry-studio",
    name: "Cherry Studio",
    protocol: "Multi-Protocol Desktop",
    icon: "message-circle",
    descKey: "HOME.CLIENTS.CHERRY_STUDIO_DESC",
  },
  {
    slug: "openclaw",
    name: "OpenClaw",
    protocol: "Autonomous Agent",
    icon: "layers",
    descKey: "HOME.CLIENTS.OPENCLAW_DESC",
  },
  {
    slug: "opencode",
    name: "OpenCode",
    protocol: "Terminal Coding Agent",
    icon: "terminal",
    descKey: "HOME.CLIENTS.OPENCODE_DESC",
  },
];

export async function IntegrationBanner() {
  const t = await getTranslations();

  return (
    <section className="matrix-rule relative z-10 py-16 lg:py-24">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
              {t("HOME.CLIENTS.KICKER")}
            </span>
            <h2 className="font-display text-2xl leading-[1.15] font-bold tracking-tight text-foreground sm:text-3xl">
              {t("HOME.INTEGRATION.PICK_TITLE", APP_VALUES)}
            </h2>
            <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
              {t("HOME.INTEGRATION.PICK_DESC", APP_VALUES)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
            <Link
              href="/chat"
              className="matrix-link inline-flex items-center gap-1.5"
            >
              <Icon name="message-circle" className="h-3.5 w-3.5" />
              <span>{t("HOME.CLIENTS.PLAYGROUND_LINK")}</span>
            </Link>
            <Link
              href="/docs/integrations"
              className="matrix-link inline-flex items-center gap-1.5 font-semibold"
            >
              <span>{t("HOME.CLIENTS.VIEW_ALL")}</span>
              <Icon name="arrow-right" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURED_CLIENTS.map((client, index) => (
            <Link
              key={client.slug}
              href={{
                pathname: "/docs/integrations/[slug]",
                params: { slug: client.slug },
              }}
              className="matrix-hud-card matrix-hover group flex flex-col gap-3 p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="border-primary/30 bg-primary/10 flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border">
                    <Icon name={client.icon} className="matrix-ink h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-foreground">
                      {client.name}
                    </h3>
                    <span className="font-mono text-[10px] tracking-wider text-(--mx-ink)">
                      {client.protocol}
                    </span>
                  </div>
                </div>
                <span
                  aria-hidden
                  className="font-mono text-[10px] tracking-widest text-muted-foreground"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>

              <p className="font-sans text-xs leading-relaxed text-(--wm-text-secondary) sm:text-sm">
                {t(client.descKey, APP_VALUES)}
              </p>

              <div className="mt-auto flex items-center gap-1.5 pt-2 font-mono text-xs">
                <span className="matrix-ink font-medium">
                  {t("HOME.INTEGRATION.VIEW_GUIDE")}
                </span>
                <Icon
                  name="arrow-right"
                  className="matrix-ink h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
