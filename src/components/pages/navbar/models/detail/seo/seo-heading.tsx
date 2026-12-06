import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/** Readable H2 for the page's main SEO sections (the small mono
 *  SectionHeading stays for sub-panels). */
export function SeoHeading(props: {
  children: ReactNode;
  description?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4", props.className)}>
      <h2 className="text-foreground text-xl font-semibold tracking-tight wrap-anywhere sm:text-2xl">
        {props.children}
      </h2>
      {props.description && (
        <p className="text-muted-foreground mt-1 text-sm leading-relaxed wrap-anywhere">
          {props.description}
        </p>
      )}
    </div>
  );
}

export function SeoSubheading(props: { children: ReactNode }) {
  return (
    <h3 className="text-foreground mb-3 text-base font-semibold">
      {props.children}
    </h3>
  );
}
