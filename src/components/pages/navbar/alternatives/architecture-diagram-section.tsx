import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import type { AlternativeContent } from "@/lib/alternatives/types";
import type { AlternativeUi } from "@/lib/alternatives/ui";
import { ArchitectureDiagram } from "./architecture-diagram";
import { DiagramExpand } from "./diagram-expand";
import { H2, SECTION, WRAP } from "./shared";

/**
 * C04. The request path drawing, an enlarged view, and a fixed strip of the
 * five facts the drawing stands on. The strip names the tested scope in
 * words, so the picture is never the only place a claim lives.
 */
export function ArchitectureDiagramSection(props: {
  content: AlternativeContent;
  ui: AlternativeUi;
}) {
  const { ui } = props;
  const { architecture } = props.content;
  const drawing = (className: string) => (
    <ArchitectureDiagram
      diagram={architecture}
      legendSolid={ui.legendSolid}
      legendDashed={ui.legendDashed}
      className={className}
    />
  );
  const evidence = [
    {
      icon: "link",
      label: ui.evidenceEndpoint,
      value: architecture.evidence.endpoint,
      mono: true,
    },
    {
      icon: "code",
      label: ui.evidenceProtocol,
      value: architecture.evidence.protocol,
    },
    {
      icon: "arrow-right-left",
      label: ui.evidenceBoundary,
      value: architecture.evidence.boundary,
    },
    {
      icon: "circle-check",
      label: ui.evidenceTested,
      value: architecture.evidence.tested,
    },
  ] as const;

  return (
    <section id="architecture" className={SECTION}>
      <div className={WRAP}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className={H2}>{architecture.title}</h2>
          <DiagramExpand
            title={architecture.title}
            expandLabel={ui.expand}
            closeLabel={ui.close}
          >
            {drawing("h-auto w-full min-w-[1100px]")}
          </DiagramExpand>
        </div>

        <figure className="mt-8">
          <div
            role="region"
            aria-label={architecture.svgTitle}
            tabIndex={0}
            className="border-border bg-card overflow-x-auto border p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent) sm:p-5"
          >
            {drawing("h-auto w-full min-w-[900px]")}
          </div>
          <figcaption className="sr-only">{architecture.svgDesc}</figcaption>
        </figure>

        <dl className="border-border bg-card divide-border mt-5 grid divide-y border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
          {evidence.map((item) => (
            <div key={item.label} className="min-w-0 p-4">
              <dt className="text-muted-foreground flex items-center gap-1.5 text-sm">
                <Icon name={item.icon} className="size-3.5" aria-hidden />
                {item.label}
              </dt>
              <dd
                className={
                  "mono" in item
                    ? "text-foreground mt-1.5 font-mono text-sm break-all"
                    : "text-foreground mt-1.5 text-sm leading-snug"
                }
              >
                {item.value}
              </dd>
            </div>
          ))}
          <div className="min-w-0 p-4">
            <dt className="text-muted-foreground flex items-center gap-1.5 text-sm">
              <Icon name="shield-check" className="size-3.5" aria-hidden />
              {ui.evidenceTerms}
            </dt>
            <dd className="mt-1.5 text-sm">
              <Link href="/privacy" className="matrix-link">
                {ui.termsLink}
              </Link>
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
