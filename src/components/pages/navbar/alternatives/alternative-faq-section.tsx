import { Icon } from "@/components/ui/icon";
import type { FaqItem } from "@/lib/alternatives/types";
import { cn } from "@/lib/utils";
import { H2, SECTION } from "./shared";

/**
 * C10. Native <details>: keyboard-operable with no script, and every answer
 * is in the server HTML whether open or closed. The same `faq` array feeds
 * the FAQPage JSON-LD, so the two cannot disagree.
 */
export function AlternativeFaqSection(props: {
  title: string;
  faq: readonly FaqItem[];
}) {
  return (
    <section id="faq" className={SECTION}>
      <div className="mx-auto max-w-4xl px-5 lg:px-10">
        <h2 className={cn(H2, "mb-8")}>{props.title}</h2>
        <div className="divide-border/70 border-border/70 divide-y border-y">
          {props.faq.map((entry, index) => (
            <details key={entry.question} className="group">
              <summary className="text-foreground flex cursor-pointer list-none items-start justify-between gap-4 py-4 text-left text-base font-semibold transition-colors hover:text-(--mx-ink) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent) sm:py-5 [&::-webkit-details-marker]:hidden">
                <span className="flex items-baseline gap-3">
                  <span
                    aria-hidden
                    className="text-muted-foreground w-6 shrink-0 font-mono text-sm font-normal tabular-nums group-open:text-(--mx-ink)"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="leading-snug">{entry.question}</span>
                </span>
                <Icon
                  name="chevron-down"
                  className="text-muted-foreground mt-1 size-4 shrink-0 transition-transform duration-200 group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p
                data-faq-answer
                className="pr-6 pb-5 pl-9 text-base leading-relaxed text-(--wm-text-secondary) sm:pr-10"
              >
                {entry.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
