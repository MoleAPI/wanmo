import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { SOURCE_CODE_URL } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";

const GATEWAY_REPO_URL = "https://github.com/MoleAPI/wanmo-api";

export async function TrustArchitectureSection() {
  const t = await getTranslations();

  return (
    <section className="matrix-rule matrix-surface relative z-10 py-16 lg:py-24">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-2xl space-y-3">
          <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
            {t("HOME.TRUST_ARCH.KICKER")}
          </span>
          <h2 className="font-display text-2xl leading-[1.15] font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
            {t("HOME.TRUST_ARCH.TITLE")}
          </h2>
          <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary) sm:text-base">
            {t("HOME.TRUST_ARCH.SUBTITLE")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* 01: Model-level circuit breaking & failover SVG */}
          <div className="matrix-hud-card flex flex-col justify-between gap-5 p-5 sm:p-6 lg:col-span-7">
            <div className="space-y-2">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="matrix-ink tracking-[0.14em] uppercase">
                  01 // FAILOVER_ROUTER
                </span>
                <span className="text-muted-foreground">4xx ≠ 5xx/429</span>
              </div>
              <h3 className="font-display text-lg font-bold text-foreground">
                {t("HOME.TRUST_ARCH.CARD1_TITLE")}
              </h3>
              <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
                {t("HOME.TRUST_ARCH.CARD1_DESC")}
              </p>
            </div>

            <div className="border-border bg-background/80 overflow-x-auto rounded-[2px] border p-3">
              <svg
                viewBox="0 0 600 132"
                role="img"
                aria-label={t("HOME.TRUST_ARCH.CARD1_TITLE")}
                className="h-auto w-full min-w-[420px]"
              >
                {/* Client Node */}
                <rect
                  x="8"
                  y="44"
                  width="108"
                  height="44"
                  rx="2"
                  fill="var(--card)"
                  stroke="var(--mx-line-strong)"
                />
                <text
                  x="62"
                  y="63"
                  textAnchor="middle"
                  fill="var(--foreground)"
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  CLIENT KEY
                </text>
                <text
                  x="62"
                  y="78"
                  textAnchor="middle"
                  fill="var(--muted-foreground)"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  X-Group: auto
                </text>

                {/* Arrow to Router */}
                <line
                  x1="116"
                  y1="66"
                  x2="168"
                  y2="66"
                  stroke="var(--mx-accent)"
                  strokeWidth="1.5"
                />

                {/* Wanmo Router */}
                <rect
                  x="168"
                  y="36"
                  width="136"
                  height="60"
                  rx="2"
                  fill="var(--card)"
                  stroke="var(--mx-accent)"
                  strokeWidth="1.5"
                />
                <text
                  x="236"
                  y="60"
                  textAnchor="middle"
                  fill="var(--mx-accent)"
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  WANMO ROUTER
                </text>
                <text
                  x="236"
                  y="77"
                  textAnchor="middle"
                  fill="var(--muted-foreground)"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  CIRCUIT BREAKER
                </text>

                {/* Branch A: Healthy */}
                <path
                  d="M304 50 C340 50, 345 24, 386 24"
                  fill="none"
                  stroke="var(--mx-accent)"
                  strokeWidth="1.5"
                />
                <rect
                  x="386"
                  y="8"
                  width="206"
                  height="32"
                  rx="2"
                  fill="var(--card)"
                  stroke="var(--mx-accent)"
                />
                <circle cx="400" cy="24" r="3.5" fill="var(--mx-accent)" />
                <text
                  x="412"
                  y="28"
                  fill="var(--foreground)"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  CH-A · HEALTHY · ACTIVE
                </text>

                {/* Branch B: Tripped / Isolated */}
                <line
                  x1="304"
                  y1="66"
                  x2="386"
                  y2="66"
                  stroke="var(--wm-tier-temp)"
                  strokeWidth="1.25"
                  strokeDasharray="4 4"
                />
                <rect
                  x="386"
                  y="50"
                  width="206"
                  height="32"
                  rx="2"
                  fill="var(--card)"
                  stroke="var(--wm-tier-temp)"
                  strokeDasharray="3 3"
                />
                <circle cx="400" cy="66" r="3.5" fill="var(--wm-tier-temp)" />
                <text
                  x="412"
                  y="70"
                  fill="var(--wm-tier-temp)"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  CH-B · 503 ISOLATED · COOLDOWN
                </text>

                {/* Branch C: Standby */}
                <path
                  d="M304 82 C340 82, 345 108, 386 108"
                  fill="none"
                  stroke="var(--mx-line-strong)"
                  strokeWidth="1.25"
                />
                <rect
                  x="386"
                  y="92"
                  width="206"
                  height="32"
                  rx="2"
                  fill="var(--card)"
                  stroke="var(--mx-line-strong)"
                />
                <circle cx="400" cy="108" r="3.5" fill="var(--wm-tier-relay)" />
                <text
                  x="412"
                  y="112"
                  fill="var(--muted-foreground)"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  CH-C · STANDBY FALLBACK
                </text>
              </svg>
            </div>
          </div>

          {/* 02: Per-Key Spend Caps & Group Pinning */}
          <div className="matrix-hud-card flex flex-col justify-between gap-5 p-5 sm:p-6 lg:col-span-5">
            <div className="space-y-2">
              <span className="matrix-ink font-mono text-[11px] tracking-[0.14em] uppercase">
                02 // KEY_GOVERNANCE
              </span>
              <h3 className="font-display text-lg font-bold text-foreground">
                {t("HOME.TRUST_ARCH.CARD2_TITLE")}
              </h3>
              <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
                {t("HOME.TRUST_ARCH.CARD2_DESC")}
              </p>
            </div>

            <div className="border-border bg-background/80 space-y-2 rounded-[2px] border p-3.5 font-mono text-xs">
              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <span className="text-foreground font-semibold">
                  sk-wm-•••8f2a
                </span>
                <span className="rounded-[2px] bg-(--mx-soft) px-1.5 py-0.5 text-[10px] text-(--mx-ink)">
                  SCOPED
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">Budget Cap</span>
                <span className="text-foreground tabular-nums">
                  $20.00 hard limit
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">Pinned Group</span>
                <span className="text-(--mx-ink)">default &gt; relay</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">Allowlist</span>
                <span className="text-foreground">claude-*, gpt-*</span>
              </div>
            </div>
          </div>

          {/* 03: Zero-Training Commitment & Upstream Transparency */}
          <div className="matrix-hud-card flex flex-col justify-between gap-5 p-5 sm:p-6 lg:col-span-5">
            <div className="space-y-2">
              <span className="matrix-ink font-mono text-[11px] tracking-[0.14em] uppercase">
                03 // DATA_BOUNDARY
              </span>
              <h3 className="font-display text-lg font-bold text-foreground">
                {t("HOME.TRUST_ARCH.CARD3_TITLE")}
              </h3>
              <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
                {t("HOME.TRUST_ARCH.CARD3_DESC")}
              </p>
            </div>

            <div className="border-border bg-background/80 flex flex-wrap gap-2 rounded-[2px] border p-3.5 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-(--mx-ink)">
                <Icon name="shield-check" className="h-3.5 w-3.5" />
                <span>TLS 1.3</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-(--mx-ink)">
                <Icon name="lock" className="h-3.5 w-3.5" />
                <span>{t("PRICING.BADGE.ZERO_TRAIN")}</span>
              </span>
              <Link
                href="/consents"
                className="border-border hover:border-(--mx-accent) inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-(--wm-text-secondary) transition-colors hover:text-foreground"
              >
                <span>{t("FOOTER.CONSENTS")}</span>
                <Icon name="arrow-right" className="h-3 w-3" />
              </Link>
            </div>
          </div>

          {/* 04: Open Source + Live /status & /ai-api-model-tester */}
          <div className="matrix-hud-card flex flex-col justify-between gap-5 p-5 sm:p-6 lg:col-span-7">
            <div className="space-y-2">
              <span className="matrix-ink font-mono text-[11px] tracking-[0.14em] uppercase">
                04 // OPEN_AUDIT &amp; VERIFY
              </span>
              <h3 className="font-display text-lg font-bold text-foreground">
                {t("HOME.TRUST_ARCH.CARD4_TITLE")}
              </h3>
              <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
                {t("HOME.TRUST_ARCH.CARD4_DESC")}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 font-mono text-xs">
              <Link
                href="/status"
                className="border-border bg-background/80 hover:border-(--mx-accent) flex items-center justify-between rounded-[2px] border px-3.5 py-2.5 transition-colors"
              >
                <span className="flex items-center gap-2 text-foreground">
                  <span className="matrix-pulse" />
                  <span>{t("HOME.TRUST_ARCH.LINK_STATUS")}</span>
                </span>
                <Icon name="arrow-right" className="matrix-ink h-3.5 w-3.5" />
              </Link>
              <Link
                href="/ai-api-model-tester"
                className="border-border bg-background/80 hover:border-(--mx-accent) flex items-center justify-between rounded-[2px] border px-3.5 py-2.5 transition-colors"
              >
                <span className="flex items-center gap-2 text-foreground">
                  <Icon name="shield-check" className="matrix-ink h-3.5 w-3.5" />
                  <span>{t("HOME.TRUST_ARCH.LINK_TESTER")}</span>
                </span>
                <Icon name="arrow-right" className="matrix-ink h-3.5 w-3.5" />
              </Link>
              <a
                href={SOURCE_CODE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="border-border bg-background/80 hover:border-(--mx-accent) flex items-center justify-between rounded-[2px] border px-3.5 py-2.5 transition-colors"
              >
                <span className="flex items-center gap-2 text-(--wm-text-secondary)">
                  <Icon name="brand-github" className="h-3.5 w-3.5" />
                  <span>MoleAPI/wanmo</span>
                </span>
                <Icon name="external-link" className="h-3 w-3 text-muted-foreground" />
              </a>
              <a
                href={GATEWAY_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="border-border bg-background/80 hover:border-(--mx-accent) flex items-center justify-between rounded-[2px] border px-3.5 py-2.5 transition-colors"
              >
                <span className="flex items-center gap-2 text-(--wm-text-secondary)">
                  <Icon name="brand-github" className="h-3.5 w-3.5" />
                  <span>MoleAPI/wanmo-api</span>
                </span>
                <Icon name="external-link" className="h-3 w-3 text-muted-foreground" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
