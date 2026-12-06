import { Icon } from "@/components/ui/icon";
import type { FaqItem } from "../seo/model-seo";
import { SeoHeading } from "../seo/seo-heading";

/** Native <details>, so every answer is in the server HTML (and matches the
 *  FAQPage JSON-LD built from the same items). */
export function ModelFaq(props: { title: string; items: readonly FaqItem[] }) {
  return (
    <section id="faq" className="mt-14 scroll-mt-24">
      <SeoHeading>{props.title}</SeoHeading>
      <div className="flex flex-col gap-2">
        {props.items.map((item) => (
          <details
            key={item.q}
            className="group border-border/60 overflow-hidden rounded-lg border"
          >
            <summary className="hover:bg-muted/30 flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-left transition-colors [&::-webkit-details-marker]:hidden">
              <h3 className="text-foreground min-w-0 flex-1 text-sm font-medium wrap-anywhere">
                {item.q}
              </h3>
              <Icon
                name="chevron-down"
                className="text-muted-foreground size-4 shrink-0 transition-transform duration-200 group-open:rotate-180"
              />
            </summary>
            <p className="text-muted-foreground px-4 pb-3 text-sm leading-relaxed wrap-anywhere">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
