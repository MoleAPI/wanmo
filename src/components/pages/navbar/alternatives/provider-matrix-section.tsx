import { Icon } from "@/components/ui/icon";
import { fill } from "@/lib/alternatives/fill";
import { PROVIDERS } from "@/lib/alternatives/pages";
import {
  ALTERNATIVES_CHECKED_AT,
  type AlternativeContent,
  type MatrixCell,
  type MatrixRow,
} from "@/lib/alternatives/types";
import type { AlternativeUi } from "@/lib/alternatives/ui";
import { cn } from "@/lib/utils";
import {
  CheckedBadge,
  H2,
  SCROLL_REGION,
  SECTION,
  StatusTag,
  TD,
  TH,
  WRAP,
} from "./shared";
import { TrackedLink, type PageRef } from "./tracking";

/**
 * C06. This service, the page's competitor and two related options, across
 * six dimensions. Every cell says in words whether it was verified. There is
 * no total score, and an unknown is "Not verified", never a cross.
 */
export function ProviderMatrixSection(props: {
  page: PageRef;
  content: AlternativeContent;
  ui: AlternativeUi;
}) {
  const { ui } = props;
  const { matrix } = props.content;
  const columns = [
    ["workload", ui.colWorkload],
    ["billing", ui.colBilling],
    ["protocol", ui.colProtocol],
    ["deployment", ui.colDeployment],
    ["limits", ui.colLimits],
  ] as const;

  const cell = (value: MatrixCell) => (
    <span className="flex flex-col items-start gap-1.5">
      <StatusTag status={value.status} ui={ui} />
      {value.text !== "—" && (
        <span className="text-foreground leading-snug">{value.text}</span>
      )}
    </span>
  );

  const source = (row: MatrixRow) => {
    const provider = PROVIDERS[row.provider];
    if (provider.sourceKind === "catalog")
      return (
        <TrackedLink
          page={props.page}
          component="pricing"
          href="/pricing"
          className="matrix-link inline-flex items-center gap-1 font-medium"
        >
          {ui.liveCatalog}
          <Icon name="arrow-right" className="size-3.5" aria-hidden />
        </TrackedLink>
      );
    if (!provider.sourceUrl) return <StatusTag status="unverified" ui={ui} />;
    return (
      <span className="flex flex-col items-start gap-1.5">
        <a
          href={provider.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="matrix-link inline-flex items-center gap-1 font-medium"
        >
          {provider.sourceKind === "pricing" ? ui.pricingPage : ui.officialSite}
          <Icon name="external-link" className="size-3.5" aria-hidden />
        </a>
        <CheckedBadge
          date={ALTERNATIVES_CHECKED_AT}
          label={fill(ui.checked, { date: ALTERNATIVES_CHECKED_AT })}
        />
      </span>
    );
  };

  return (
    <section id="options" className={SECTION}>
      <div className={WRAP}>
        <h2 className={H2}>{matrix.title}</h2>
        <div
          role="region"
          aria-label={ui.matrixCaption}
          tabIndex={0}
          className={cn(SCROLL_REGION, "mt-8")}
        >
          <table className="w-full min-w-[980px] border-collapse">
            <caption className="sr-only">{ui.matrixCaption}</caption>
            <thead className="border-border border-b">
              <tr>
                <th scope="col" className={TH}>
                  {ui.provider}
                </th>
                {columns.map(([key, label]) => (
                  <th key={key} scope="col" className={TH}>
                    {label}
                  </th>
                ))}
                <th scope="col" className={TH}>
                  {ui.colSource}
                </th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {matrix.rows.map((row) => (
                <tr
                  key={row.provider}
                  className={
                    row.provider === "wanmo" ? "bg-(--mx-bar)" : undefined
                  }
                >
                  <th
                    scope="row"
                    className={cn(
                      TD,
                      "text-foreground text-left font-semibold whitespace-nowrap",
                    )}
                  >
                    {PROVIDERS[row.provider].name || ui.vendorDirect}
                  </th>
                  {columns.map(([key]) => (
                    <td key={key} className={TD}>
                      {cell(row[key])}
                    </td>
                  ))}
                  <td className={TD}>{source(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
