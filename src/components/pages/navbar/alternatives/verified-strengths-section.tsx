import { Icon } from "@/components/ui/icon";
import type {
  AlternativeContent,
  StrengthMock,
} from "@/lib/alternatives/types";
import type { AlternativeUi } from "@/lib/alternatives/ui";
import { cn } from "@/lib/utils";
import { CARD, CARD_TITLE, H2, Pill, SECTION, WRAP } from "./shared";
import { TrackedLink, type PageRef } from "./tracking";

/*
 * Redacted-shape mockups. They show which FIELDS a request, a bill line or a
 * catalog row has. Every value is a redaction bar, so no figure, id or model
 * name can be mistaken for a real record, and each one is labelled as an
 * illustrative format.
 */
const MOCK_FIELDS: Record<
  StrengthMock,
  readonly (readonly [string, number])[]
> = {
  request: [
    ["POST", 9],
    ["authorization", 7],
    ["model", 5],
    ["messages", 8],
  ],
  bill: [
    ["request_id", 6],
    ["model", 5],
    ["tokens", 4],
    ["cost_usd", 3],
  ],
  catalog: [
    ["model", 6],
    ["unit", 4],
    ["price", 3],
    ["updated_at", 5],
  ],
};

function SchemaMock(props: { mock: StrengthMock; label: string }) {
  return (
    <figure className="border-border border-b bg-(--mx-bar) px-5 py-4">
      <div aria-hidden className="flex flex-col gap-1.5 font-mono text-sm">
        {MOCK_FIELDS[props.mock].map(([field, width]) => (
          <div key={field} className="flex items-center gap-3">
            <span className="w-28 shrink-0 text-(--wm-text-secondary)">
              {field}
            </span>
            <span
              className="bg-foreground/25 block h-3"
              style={{ width: `${width}rem` }}
            />
          </div>
        ))}
      </div>
      <figcaption className="mt-3">
        <Pill icon="info">{props.label}</Pill>
      </figcaption>
    </figure>
  );
}

/**
 * C08. Capability → verified scope → evidence → limit, one row each. The
 * limit is on the card, the same size as the capability.
 */
export function VerifiedStrengthsSection(props: {
  page: PageRef;
  content: AlternativeContent;
  ui: AlternativeUi;
}) {
  const { ui } = props;
  const { strengths } = props.content;
  return (
    <section id="verified" className={SECTION}>
      <div className={WRAP}>
        <h2 className={H2}>{strengths.title}</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {strengths.cards.map((card) => (
            <article
              key={card.capability}
              className={cn(CARD, "flex flex-col")}
            >
              <SchemaMock mock={card.mock} label={ui.mockLabel} />
              <dl className="flex flex-1 flex-col gap-3 p-5 text-sm">
                <div>
                  <dt className="sr-only">{ui.capability}</dt>
                  <dd className={CARD_TITLE}>{card.capability}</dd>
                </div>
                <div className="flex items-start gap-2">
                  <dt>
                    <Pill tone="ok" icon="check">
                      {ui.scope}
                    </Pill>
                  </dt>
                  <dd className="text-foreground leading-snug">{card.scope}</dd>
                </div>
                <div className="flex items-start gap-2">
                  <dt>
                    <Pill tone="accent" icon="link">
                      {ui.evidence}
                    </Pill>
                  </dt>
                  <dd>
                    <TrackedLink
                      page={props.page}
                      component="strengths"
                      href={card.evidenceHref}
                      className="matrix-link inline-flex items-center gap-1 font-medium"
                    >
                      {card.evidence}
                      <Icon
                        name="arrow-right"
                        className="size-3.5"
                        aria-hidden
                      />
                    </TrackedLink>
                  </dd>
                </div>
                <div className="flex items-start gap-2">
                  <dt>
                    <Pill tone="warn">{ui.limit}</Pill>
                  </dt>
                  <dd className="leading-snug text-(--wm-text-secondary)">
                    {card.limit}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
