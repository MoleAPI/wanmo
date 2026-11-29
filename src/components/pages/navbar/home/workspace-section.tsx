import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { getCachedPaidChatModels } from "@/lib/api/page-data";
import { env } from "@/lib/config/env";
import { getTranslations } from "next-intl/server";
import { ChatMockLazy } from "./chat-mock-lazy";
import type { MockData, MockModel } from "./chat-mock-view";
import { WorkspacePanesArt } from "./marketing-art";

const PILLARS = [
  { icon: "layers", key: "HOME.WORKSPACE.PILLAR_CHAT" },
  { icon: "bot", key: "HOME.WORKSPACE.PILLAR_AGENT" },
  { icon: "upload", key: "HOME.WORKSPACE.PILLAR_IMPORT" },
] as const;

// Second conversion pillar: /chat positioned as the AI Workspace. The mock is
// the lazy chunk; the poster is its static fallback (no Suspense boundary).
export async function WorkspaceSection() {
  const t = await getTranslations();
  const demoModels: MockModel[] = await getCachedPaidChatModels(4).catch(
    () => [],
  );
  if (demoModels.length === 0) {
    demoModels.push({
      name: t("HOME.CHAT.MOCK.MODEL_NAME"),
      vendor: t("HOME.CHAT.MOCK.MODEL_NAME"),
    });
  }

  const data: MockData = {
    models: demoModels,
    convs: [
      {
        vendor: "nemotron",
        label: t("HOME.CHAT.MOCK.CONV1"),
        message: t("HOME.CHAT.MOCK.MSG_AI"),
        demoUser: t("HOME.CHAT.MOCK.DEMO_USER"),
        demoAi: t("HOME.CHAT.MOCK.DEMO_AI"),
        tokens: t("HOME.CHAT.MOCK.TOKENS", { in: 148, out: 297 }),
      },
      {
        vendor: "claude",
        label: t("HOME.CHAT.MOCK.CONV2"),
        message: t("HOME.CHAT.MOCK.MSG_AI_2"),
        demoUser: t("HOME.CHAT.MOCK.DEMO_USER_2"),
        demoAi: t("HOME.CHAT.MOCK.DEMO_AI_2"),
        tokens: t("HOME.CHAT.MOCK.TOKENS", { in: 312, out: 184 }),
      },
      {
        vendor: "gemini",
        label: t("HOME.CHAT.MOCK.CONV3"),
        message: t("HOME.CHAT.MOCK.MSG_AI_3"),
        demoUser: t("HOME.CHAT.MOCK.DEMO_USER_3"),
        demoAi: t("HOME.CHAT.MOCK.DEMO_AI_3"),
        tokens: t("HOME.CHAT.MOCK.TOKENS", { in: 95, out: 142 }),
      },
    ],
    menu: [
      { icon: "users", label: t("RP.SIDEBAR_TAB_CHARACTERS") },
      { icon: "user", label: t("RP.SIDEBAR_TAB_PERSONAS") },
      { icon: "book-text", label: t("RP.SIDEBAR_TAB_LOREBOOKS") },
      { icon: "sliders-horizontal", label: t("RP.SIDEBAR_TAB_PRESETS") },
      { icon: "layers", label: t("RP.SIDEBAR_TAB_CARDS") },
    ],
    dialogs: [
      {
        title: t("RP.SIDEBAR_TAB_CHARACTERS"),
        rows: [
          {
            name: t("HOME.CHAT.MOCK.CONV1"),
            sub: t("HOME.CHAT.MOCK.DLG.CHAR1"),
          },
          {
            name: t("HOME.CHAT.MOCK.CONV2"),
            sub: t("HOME.CHAT.MOCK.DLG.CHAR2"),
          },
          {
            name: t("HOME.CHAT.MOCK.CONV3"),
            sub: t("HOME.CHAT.MOCK.DLG.CHAR3"),
          },
        ],
      },
      {
        title: t("RP.SIDEBAR_TAB_PERSONAS"),
        rows: [
          {
            name: t("HOME.CHAT.MOCK.DLG.PERSONA1"),
            sub: t("HOME.CHAT.MOCK.DLG.PERSONA1_SUB"),
          },
          {
            name: t("HOME.CHAT.MOCK.DLG.PERSONA2"),
            sub: t("HOME.CHAT.MOCK.DLG.PERSONA2_SUB"),
          },
        ],
      },
      {
        title: t("RP.SIDEBAR_TAB_LOREBOOKS"),
        rows: [
          {
            name: t("HOME.CHAT.MOCK.DLG.LORE1"),
            sub: t("HOME.CHAT.MOCK.DLG.LORE1_SUB"),
          },
          {
            name: t("HOME.CHAT.MOCK.DLG.LORE2"),
            sub: t("HOME.CHAT.MOCK.DLG.LORE2_SUB"),
          },
        ],
      },
      {
        title: t("RP.SIDEBAR_TAB_PRESETS"),
        rows: [
          {
            name: t("HOME.CHAT.MOCK.DLG.PRESET1"),
            sub: t("HOME.CHAT.MOCK.DLG.PRESET1_SUB"),
          },
          {
            name: t("HOME.CHAT.MOCK.DLG.PRESET2"),
            sub: t("HOME.CHAT.MOCK.DLG.PRESET2_SUB"),
          },
        ],
      },
      {
        title: t("RP.SIDEBAR_TAB_CARDS"),
        rows: [
          {
            name: t("HOME.CHAT.MOCK.DLG.CARD1"),
            sub: t("HOME.CHAT.MOCK.DLG.CARD1_SUB"),
          },
          {
            name: t("HOME.CHAT.MOCK.DLG.CARD2"),
            sub: t("HOME.CHAT.MOCK.DLG.CARD2_SUB"),
          },
        ],
      },
    ],
    newChat: {
      title: t("HOME.CHAT.MOCK.NEW_CONV_TITLE"),
      demoUser: t("HOME.CHAT.MOCK.NEW_DEMO_USER"),
      demoAi: t("HOME.CHAT.MOCK.NEW_DEMO_AI"),
      tokens: t("HOME.CHAT.MOCK.TOKENS", { in: 64, out: 128 }),
    },
    strings: {
      newChat: t("HOME.CHAT.MOCK.NEW_CHAT"),
      badge: t("HOME.WORKSPACE.MOCK_BADGE"),
      input: t("HOME.CHAT.MOCK.INPUT"),
      tokens: t("HOME.CHAT.MOCK.TOKENS", { in: 64, out: 128 }),
      menuLabel: t("HOME.CHAT.MOCK.MENU_LABEL"),
      newChatEmpty: t("HOME.CHAT.MOCK.NEW_CHAT_EMPTY"),
    },
  };

  return (
    <section className="matrix-rule matrix-surface relative z-10 py-14 lg:py-20">
      <div className="mx-auto grid max-w-[1280px] items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
        <div className="space-y-6 lg:col-span-5">
          <div className="space-y-3">
            <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
              {t("HOME.WORKSPACE.KICKER")}
            </span>
            <h2 className="font-display text-foreground text-2xl leading-[1.15] font-bold tracking-tight sm:text-3xl">
              {t("HOME.WORKSPACE.TITLE")}
            </h2>
          </div>

          <ul className="space-y-2.5">
            {PILLARS.map((pillar) => (
              <li
                key={pillar.key}
                className="border-border bg-card/80 flex items-center gap-3 rounded-[2px] border px-3.5 py-2.5"
              >
                <Icon
                  name={pillar.icon}
                  className="matrix-ink h-4 w-4 shrink-0"
                />
                <span className="text-foreground font-sans text-sm">
                  {t(pillar.key)}
                </span>
              </li>
            ))}
          </ul>

          <p className="flex items-start gap-2 font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
            <Icon
              name="shield-check"
              className="matrix-ink mt-0.5 h-4 w-4 shrink-0"
            />
            <span>{t("HOME.WORKSPACE.PRIVACY")}</span>
          </p>

          <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
            <Link
              href="/chat"
              className="matrix-cta-ghost inline-flex h-10 items-center gap-2 px-5 font-bold tracking-[0.12em] uppercase"
            >
              <Icon name="message-circle" className="h-3.5 w-3.5" />
              {t("HOME.WORKSPACE.CTA")}
            </Link>
            <Link
              href="/chat/presets"
              className="matrix-link inline-flex items-center gap-1.5"
            >
              {t("HOME.WORKSPACE.CTA_IMPORT")}
              <Icon name="arrow-right" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="matrix-hud-card overflow-hidden">
            <div aria-hidden className="matrix-term-bar">
              <span className="truncate">
                {`${env.appName.toLowerCase()}@matrix:~$ workspace --agent`}
              </span>
              <span className="matrix-pulse" />
            </div>
            <div className="lg:hidden">
              <WorkspacePanesArt />
            </div>
            <div className="hidden lg:block">
              <ChatMockLazy data={data} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
