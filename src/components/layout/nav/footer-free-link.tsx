"use client";

import { usePricingCountsQuery } from "@/hooks/models/pricing-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { Link } from "@/i18n/navigation";
import { showFreeSurfaces } from "@/lib/api/pricing";

/**
 * The footer's one :free entry point, shown only while the catalog has free
 * models. It reads the counts query only AFTER hydration, on purpose.
 *
 * The footer sits in the (navbar) layout. While a page segment still awaits
 * its data on the server, React renders the footer FIRST, and a query the
 * footer builds then (even disabled) already exists when the page's
 * `HydrationBoundary` arrives. TanStack hydrates existing queries in an
 * effect, which never runs on the server, so the page SSRs without its
 * prefetched counts while the browser hydrates with them: React #418 on home
 * ("主流模型" in the HTML, "87+ 模型" on the client). Never move this read
 * back into the first render, and never let layout chrome read a query a
 * page prefetches during SSR.
 */
export function FooterFreeLink(props: { label: string }) {
  const hydrated = useHydrated();
  return hydrated ? <FreeLink label={props.label} /> : null;
}

function FreeLink(props: { label: string }) {
  const freeCount = usePricingCountsQuery().data?.free;
  if (!showFreeSurfaces(freeCount)) return null;
  return (
    <li>
      <Link
        href={{ pathname: "/models", query: { free: "true" } }}
        className="text-foreground/70 hover:text-foreground transition-colors"
      >
        {props.label}
      </Link>
    </li>
  );
}
