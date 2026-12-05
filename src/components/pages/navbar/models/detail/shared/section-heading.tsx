import { getVendorTheme } from "@/lib/config/vendor-registry";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type Theme = ReturnType<typeof getVendorTheme>;

const HEADING =
  "flex min-w-0 items-center gap-2 text-sm font-medium wrap-anywhere";

// Shared section label used across model-detail sections.
// `action` renders a right-aligned slot (period tabs); `icon` a leading glyph.
export function SectionHeading(props: {
  theme: Theme;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  const heading = (
    <h2 className={cn(HEADING, props.theme.text)}>
      {props.icon && (
        <span className="flex size-4 shrink-0 items-center justify-center">
          {props.icon}
        </span>
      )}
      {props.children}
    </h2>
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
    <h2 className={cn(HEADING, props.className ?? "mb-3", props.theme.text)}>
      {props.icon && (
        <span className="flex size-4 shrink-0 items-center justify-center">
          {props.icon}
        </span>
      )}
      {props.children}
    </h2>
  );
}
