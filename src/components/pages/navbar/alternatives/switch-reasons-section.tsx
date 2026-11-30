import { Icon } from "@/components/ui/icon";
import type { AlternativeContent } from "@/lib/alternatives/types";
import type { AlternativeUi } from "@/lib/alternatives/ui";
import { cn } from "@/lib/utils";
import { ReasonArtwork } from "./reason-art";
import { CARD, CARD_TITLE, CELL_TEXT, H2, Pill, SECTION, WRAP } from "./shared";
import { TrackedLink, type PageRef } from "./tracking";

/**
 * C03. Three evidence cards (drawing, claim, limit, link) and one card that
 * argues the other way: when the reader should stay where they are. A reason
 * to switch is never written as a defect of the other service.
 */
export function SwitchReasonsSection(props: {
  page: PageRef;
  content: AlternativeContent;
  ui: AlternativeUi;
}) {
  const { reasons } = props.content;
  return (
    <section id="reasons" className={SECTION}>
      <div className={WRAP}>
        <h2 className={H2}>{reasons.title}</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {reasons.cards.map((card, index) => (
            <article key={card.title} className={cn(CARD, "flex flex-col")}>
              <div className="border-border border-b bg-(--mx-bar) px-5 py-4">
                <ReasonArtwork art={card.art} />
              </div>
              <div className="flex flex-1 flex-col gap-3 p-5">
                <h3 className={cn(CARD_TITLE, "flex items-center gap-2")}>
                  <span
                    aria-hidden
                    className="font-mono text-sm text-(--mx-ink) tabular-nums"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {card.title}
                </h3>
                <p className={CELL_TEXT}>{card.claim}</p>
                <p className="flex items-start gap-2 text-sm text-(--wm-text-secondary)">
                  <Pill tone="warn">{props.ui.limit}</Pill>
                  <span className="leading-snug">{card.limit}</span>
                </p>
                <TrackedLink
                  page={props.page}
                  component="reasons"
                  href={card.href}
                  className="matrix-link mt-auto inline-flex items-center gap-1.5 pt-2 text-sm font-medium"
                >
                  {card.link}
                  <Icon name="arrow-right" className="size-3.5" aria-hidden />
                </TrackedLink>
              </div>
            </article>
          ))}
        </div>

        <aside
          aria-labelledby="keep-title"
          className="mt-5 border-2 border-(--wm-warn) bg-(--wm-warn-bg) p-5 md:p-6"
        >
          <h3
            id="keep-title"
            className="text-foreground flex items-center gap-2 text-lg font-semibold"
          >
            <Icon name="shield-check" className="size-5 text-(--wm-warn)" />
            {reasons.keepTitle}
          </h3>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {reasons.keep.map((item) => (
              <li
                key={item}
                className="border-border bg-card text-foreground flex items-start gap-2 border p-3 text-sm leading-snug"
              >
                <Icon
                  name="check"
                  className="mt-0.5 size-4 shrink-0 text-(--wm-warn)"
                  aria-hidden
                />
                {item}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </section>
  );
}
