import { Icon } from "@/components/ui/icon";
import type { AlternativeContent } from "@/lib/alternatives/types";
import type { AlternativeUi } from "@/lib/alternatives/ui";
import { cn } from "@/lib/utils";
import { H2, SCROLL_REGION, SECTION, TD, TH, WRAP } from "./shared";
import { TrackedLink, type PageRef } from "./tracking";

/**
 * C09. Four kinds of team, each with the condition under which this service
 * fits AND the condition under which they should keep what they have. Next
 * steps go to routes that exist today only.
 */
export function TeamFitMatrixSection(props: {
  page: PageRef;
  content: AlternativeContent;
  ui: AlternativeUi;
}) {
  const { ui } = props;
  const { teams } = props.content;
  return (
    <section id="teams" className={SECTION}>
      <div className={WRAP}>
        <h2 className={H2}>{teams.title}</h2>
        <div
          role="region"
          aria-label={ui.teamsCaption}
          tabIndex={0}
          className={cn(SCROLL_REGION, "mt-8")}
        >
          <table className="w-full min-w-[900px] border-collapse">
            <caption className="sr-only">{ui.teamsCaption}</caption>
            <thead className="border-border border-b">
              <tr>
                <th scope="col" className={TH}>
                  {ui.colTeam}
                </th>
                <th scope="col" className={TH}>
                  {ui.colJob}
                </th>
                <th scope="col" className={TH}>
                  <span className="inline-flex items-center gap-1.5 text-(--wm-ok)">
                    <Icon name="check" className="size-4" aria-hidden />
                    {ui.colFit}
                  </span>
                </th>
                <th scope="col" className={TH}>
                  <span className="inline-flex items-center gap-1.5 text-(--wm-warn)">
                    <Icon name="shield-check" className="size-4" aria-hidden />
                    {ui.colKeep}
                  </span>
                </th>
                <th scope="col" className={TH}>
                  {ui.colNext}
                </th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {teams.rows.map((row) => (
                <tr key={row.team}>
                  <th
                    scope="row"
                    className={cn(
                      TD,
                      "text-foreground text-left font-semibold",
                    )}
                  >
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      <span className="flex size-8 shrink-0 items-center justify-center border border-(--mx-accent) text-(--mx-ink)">
                        <Icon name={row.icon} className="size-4" aria-hidden />
                      </span>
                      {row.team}
                    </span>
                  </th>
                  <td className={cn(TD, "text-(--wm-text-secondary)")}>
                    {row.job}
                  </td>
                  <td className={cn(TD, "text-foreground")}>{row.fit}</td>
                  <td className={cn(TD, "text-foreground")}>{row.keep}</td>
                  <td className={TD}>
                    <TrackedLink
                      page={props.page}
                      component="teams"
                      href={row.href}
                      className="matrix-link inline-flex items-center gap-1 font-medium whitespace-nowrap"
                    >
                      {row.link}
                      <Icon
                        name="arrow-right"
                        className="size-3.5"
                        aria-hidden
                      />
                    </TrackedLink>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
