import { Icon } from "@/components/ui/icon";
import type { AlternativeContent } from "@/lib/alternatives/types";
import type { AlternativeUi } from "@/lib/alternatives/ui";
import { cn } from "@/lib/utils";
import {
  CARD,
  CARD_TITLE,
  CELL_TEXT,
  CTA_GHOST,
  H2,
  NumberBadge,
  SCROLL_REGION,
  SECTION,
  TD,
  TH,
  WRAP,
} from "./shared";
import { TrackedLink, type PageRef } from "./tracking";

/**
 * The full version of C02, anchored at #migrate: three numbered steps, the
 * field mapping checklist (fal.ai and Replicate) and the way back. Rollback
 * is part of the plan, not a footnote.
 */
export function MigrationStepsSection(props: {
  page: PageRef;
  content: AlternativeContent;
  ui: AlternativeUi;
}) {
  const { ui } = props;
  const { migration } = props.content;
  return (
    <section id="migrate" className={SECTION}>
      <div className={WRAP}>
        <h2 className={H2}>{migration.sectionTitle}</h2>
        <ol className="mt-8 grid gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:items-stretch">
          {migration.steps.map((step, index) => (
            <li key={step.title} className="contents">
              {index > 0 && (
                <Icon
                  name="arrow-right"
                  aria-hidden
                  className="text-muted-foreground hidden size-5 self-center md:block"
                />
              )}
              <div className={cn(CARD, "flex gap-3 p-5")}>
                <NumberBadge n={index + 1} />
                <div className="min-w-0">
                  <h3 className={CARD_TITLE}>{step.title}</h3>
                  <p className={cn(CELL_TEXT, "mt-1")}>{step.body}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>

        {migration.mapping && migration.mappingTitle && (
          <div className="mt-8">
            <h3 className={CARD_TITLE}>{migration.mappingTitle}</h3>
            <div
              role="region"
              aria-label={migration.mappingTitle}
              tabIndex={0}
              className={cn(SCROLL_REGION, "mt-3")}
            >
              <table className="w-full min-w-[640px] border-collapse">
                <thead className="border-border border-b">
                  <tr>
                    <th scope="col" className={TH}>
                      {ui.mapFrom}
                    </th>
                    <th scope="col" className={TH}>
                      <span className="sr-only">→</span>
                    </th>
                    <th scope="col" className={TH}>
                      {ui.mapTo}
                    </th>
                    <th scope="col" className={TH}>
                      {ui.mapCheck}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {migration.mapping.map((row) => (
                    <tr key={row.from}>
                      <th
                        scope="row"
                        className={cn(
                          TD,
                          "text-foreground text-left font-medium",
                        )}
                      >
                        {row.from}
                      </th>
                      <td className={cn(TD, "text-muted-foreground")}>
                        <Icon
                          name="arrow-right"
                          className="size-4"
                          aria-hidden
                        />
                      </td>
                      <td className={cn(TD, "text-(--mx-ink)")}>{row.to}</td>
                      <td className={cn(TD, "text-(--wm-text-secondary)")}>
                        {row.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-foreground flex items-center gap-2 pr-2 text-base font-semibold">
              <Icon name="rotate-ccw" className="size-4 text-(--wm-warn)" />
              {migration.rollbackTitle}
            </h3>
            {migration.rollback.map((item) => (
              <span
                key={item}
                className="border-border bg-card text-foreground border px-2.5 py-1 text-sm"
              >
                {item}
              </span>
            ))}
          </div>
          <TrackedLink
            page={props.page}
            component="migration_steps"
            href="/docs/integrations"
            className={cn(CTA_GHOST, "shrink-0")}
          >
            {ui.docsLink}
            <Icon name="arrow-right" className="size-4" aria-hidden />
          </TrackedLink>
        </div>
      </div>
    </section>
  );
}
