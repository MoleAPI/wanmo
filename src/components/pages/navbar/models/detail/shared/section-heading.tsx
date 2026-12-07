import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

const HEADING =
  "text-foreground flex min-w-0 items-center gap-2 text-lg font-semibold wrap-anywhere";

// Shared section label used across model-detail sections.
// `action` renders a right-aligned slot (period tabs); `icon` a leading glyph.
export function SectionHeading(props: {
  as?: "h2" | "h3";
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  const Heading = props.as ?? "h2";
  const heading = (
    <Heading className={HEADING}>
      {props.icon && (
        <span className="flex size-4 shrink-0 items-center justify-center">
          {props.icon}
        </span>
      )}
      {props.children}
    </Heading>
  );

  if (props.action) {
    return (
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2",
          props.className ?? "mb-3",
        )}
      >
        {heading}
        {props.action}
      </div>
    );
  }

  return (
    <Heading className={cn(HEADING, props.className ?? "mb-3")}>
      {props.icon && (
        <span className="flex size-4 shrink-0 items-center justify-center">
          {props.icon}
        </span>
      )}
      {props.children}
    </Heading>
  );
}
