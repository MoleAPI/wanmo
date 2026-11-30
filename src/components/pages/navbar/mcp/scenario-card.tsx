import { CARD } from "@/components/pages/navbar/skills/skills-style";
import { Pill } from "@/components/pages/navbar/skills/skills-ui";
import { Icon } from "@/components/ui/icon";
import type { McpLocale, WanmoMcpScenario } from "@/lib/ecosystem/mcp-registry";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { CopyPromptButton } from "./copy-prompt-button";

/**
 * One scenario of the official server. Three lines under the picture:
 * title, pills, copy button. The picture is a model cover that already
 * ships with the site (so it cannot break) and is captioned as a cover,
 * never passed off as this scenario's output. A read-only scenario has no
 * picture and draws its icon instead.
 */
export function ScenarioCard(props: {
  scenario: WanmoMcpScenario;
  locale: McpLocale;
}) {
  const t = useTranslations();
  const { scenario, locale } = props;
  return (
    <li
      data-scenario={scenario.id}
      className={cn(CARD, "flex flex-col overflow-hidden")}
    >
      <div className="bg-muted/40 relative flex aspect-video items-center justify-center overflow-hidden">
        {scenario.preview ? (
          <>
            <picture>
              <source srcSet={scenario.preview.avif} type="image/avif" />
              <img
                src={scenario.preview.webp}
                alt=""
                width={640}
                height={360}
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
            </picture>
            <span className="bg-background/85 text-foreground absolute bottom-2 left-2 px-2 py-0.5 text-xs">
              {t("MCP.COVER_NOTE")}
            </span>
          </>
        ) : (
          <Icon
            name={scenario.icon}
            className="size-12 text-(--mx-ink)"
            aria-hidden
          />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="text-foreground flex items-center gap-2 text-base font-semibold">
          <Icon
            name={scenario.icon}
            className="size-4 shrink-0 text-(--mx-ink)"
            aria-hidden
          />
          <span className="truncate">{scenario.title[locale]}</span>
        </h3>
        <ul className="flex flex-wrap gap-1.5">
          {scenario.tags.map((tag) => (
            <li key={tag.en}>
              <Pill tone={scenario.spends ? "neutral" : "ok"}>
                {tag[locale]}
              </Pill>
            </li>
          ))}
        </ul>
        <div className="mt-auto">
          <CopyPromptButton
            text={scenario.prompt[locale]}
            label={t("MCP.COPY_PROMPT")}
          />
        </div>
      </div>
    </li>
  );
}
