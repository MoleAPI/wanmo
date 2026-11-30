"use client";

import { tintClass, vendorTint } from "@/components/elements/brand/tint";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { resolveModelVendor } from "@/lib/api/model-vendor";
import { vendorDisplayName } from "@/lib/api/pricing";
import { cn } from "@/lib/utils";
import { hasRealVendor } from "@/lib/utils/base";

/**
 * The vendor's official colour mark + its name (spec v2.3 §6.9), for every
 * model card, row and cover corner. An "Unknown" vendor is filled from the
 * model id first; when even the id cannot name one, nothing renders, so
 * "Unknown" never reaches the page. A mono-only mark (OpenAI, Anthropic)
 * takes the vendor colour through `--wm-tint`.
 */
export function VendorBrand(props: {
  vendor: string;
  modelName?: string;
  size?: number;
  className?: string;
}) {
  const vendor = resolveModelVendor(props.vendor, props.modelName);
  if (!hasRealVendor(vendor)) return null;
  const tint = vendorTint(vendor, props.modelName);

  return (
    <span
      className={cn(
        tint && tintClass(tint),
        "inline-flex min-w-0 items-center gap-1.5",
        props.className,
      )}
    >
      <VendorIcon
        vendor={vendor}
        size={props.size ?? 16}
        color
        className={tint ? "text-(--wm-tint)" : "text-foreground"}
      />
      <span className={cn("truncate", tint && "font-medium text-(--wm-tint)")}>
        {vendorDisplayName(vendor)}
      </span>
    </span>
  );
}
