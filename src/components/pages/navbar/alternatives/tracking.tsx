"use client";

import { Link } from "@/i18n/navigation";
import type { ComparisonComponent } from "@/lib/analytics";
import { trackEvent } from "@/lib/analytics";
import type {
  AlternativeRoute,
  AlternativeSlug,
} from "@/lib/alternatives/types";
import { useEffect, type ReactNode } from "react";

export type PageRef = { slug: AlternativeSlug; locale: string };

/** One `comparison_view` per page view. Slug and locale only. */
export function ComparisonViewTracker(props: PageRef) {
  useEffect(() => {
    trackEvent("comparison_view", {
      page_slug: props.slug,
      locale: props.locale,
    });
  }, [props.slug, props.locale]);
  return null;
}

/** An internal link to one of the four live product routes, reported as
 *  `integration_click` with the logical route it leads to. */
export function TrackedLink(props: {
  page: PageRef;
  component: ComparisonComponent;
  href: AlternativeRoute;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={props.href}
      className={props.className}
      onClick={() =>
        trackEvent("integration_click", {
          page_slug: props.page.slug,
          locale: props.page.locale,
          component: props.component,
          target_route: props.href,
        })
      }
    >
      {props.children}
    </Link>
  );
}
