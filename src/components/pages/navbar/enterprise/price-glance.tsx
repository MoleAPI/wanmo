"use client";

import { DiscountBadge } from "@/components/elements/pricing/discount-badge";
import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import { Link } from "@/i18n/navigation";
import type { BillingMethod } from "@/lib/api/model-modality";
import { msg, type TranslationKey } from "@/lib/config/constants";
import { useTranslations } from "next-intl";
import {
  buildEnterprisePriceRows,
  type EnterprisePriceColumn,
  type EnterprisePriceRow,
} from "./price-rows";

const UNIT_LABEL: Record<BillingMethod, TranslationKey> = {
  tokens: msg("ENTERPRISE.GLANCE.UNIT.TOKENS"),
  tokens_image: msg("ENTERPRISE.GLANCE.UNIT.TOKENS_IMAGE"),
  tokens_video: msg("ENTERPRISE.GLANCE.UNIT.TOKENS_VIDEO"),
  tokens_audio: msg("ENTERPRISE.GLANCE.UNIT.TOKENS_AUDIO"),
  image: msg("ENTERPRISE.GLANCE.UNIT.IMAGE"),
  second: msg("ENTERPRISE.GLANCE.UNIT.SECOND"),
  request: msg("ENTERPRISE.GLANCE.UNIT.REQUEST"),
};

const TH = "px-4 py-3 text-left font-medium whitespace-nowrap";
const TD = "px-4 py-3 align-top";

/**
 * Enterprise page E02. Reads the public catalog the page prefetched; when it
 * cannot be read the table is replaced by one line pointing at the pricing
 * page, and the rest of the page (and the inquiry form) is unaffected.
 */
export function PriceGlance() {
  const t = useTranslations();
  const catalog = usePricingCatalogQuery();
  const rows = buildEnterprisePriceRows(catalog.data?.models);

  const seeDetails = (row: EnterprisePriceRow) => (
    <Link href={row.detailHref} className="matrix-link font-sans">
      {t("ENTERPRISE.GLANCE.SEE_DETAILS")}
    </Link>
  );
  // An unknown price links to the model page; a column that does not apply
  // says so. Neither is ever rendered as a zero.
  const fallback = (row: EnterprisePriceRow, column: EnterprisePriceColumn) =>
    row.notApplicable.includes(column) ? (
      <span className="text-muted-foreground font-sans">
        {t("ENTERPRISE.GLANCE.NOT_APPLICABLE")}
      </span>
    ) : (
      seeDetails(row)
    );

  if (rows.length === 0) {
    return (
      <div
        className="border-border bg-card flex min-h-40 items-center border px-5 py-6"
        aria-busy={catalog.isPending}
      >
        {!catalog.isPending && (
          <p className="text-sm text-(--wm-text-secondary)">
            {t("ENTERPRISE.GLANCE.UNAVAILABLE")}
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label={t("ENTERPRISE.GLANCE.CAPTION")}
      tabIndex={0}
      className="border-border bg-card overflow-x-auto border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent)"
    >
      <table className="w-full min-w-[820px] border-collapse text-sm">
        <caption className="sr-only">{t("ENTERPRISE.GLANCE.CAPTION")}</caption>
        <thead className="border-border text-muted-foreground border-b">
          <tr>
            <th scope="col" className={TH}>
              {t("ENTERPRISE.GLANCE.COL_MODEL")}
            </th>
            <th scope="col" className={TH}>
              {t("ENTERPRISE.GLANCE.COL_API")}
            </th>
            <th scope="col" className={TH}>
              {t("ENTERPRISE.GLANCE.COL_INPUT")}
            </th>
            <th scope="col" className={TH}>
              {t("ENTERPRISE.GLANCE.COL_OUTPUT")}
            </th>
            <th scope="col" className={TH}>
              {t("ENTERPRISE.GLANCE.COL_CACHE")}
            </th>
            <th scope="col" className={TH}>
              {t("ENTERPRISE.GLANCE.COL_UNIT")}
            </th>
            <th scope="col" className={TH}>
              {t("ENTERPRISE.GLANCE.COL_UPDATED")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-border divide-y">
          {rows.map((row) => (
            <tr key={row.modelId}>
              <th scope="row" className={`${TD} text-left font-medium`}>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Link href={row.detailHref} className="matrix-link break-all">
                    {row.modelName}
                  </Link>
                  {/* Only a verified saving against the provider's own list
                      price; a row without one shows no badge. */}
                  {row.discountPct !== null && (
                    <DiscountBadge discountPct={row.discountPct} />
                  )}
                </span>
                <span className="text-muted-foreground mt-0.5 block text-xs font-normal">
                  {row.vendor}
                </span>
              </th>
              <td className={TD}>
                {row.nativeProtocols.length > 0
                  ? row.nativeProtocols.join(", ")
                  : seeDetails(row)}
              </td>
              <td className={`${TD} font-mono tabular-nums`}>
                {row.input ?? fallback(row, "input")}
              </td>
              <td className={`${TD} font-mono tabular-nums`}>
                {row.output ?? fallback(row, "output")}
              </td>
              <td className={`${TD} font-mono tabular-nums`}>
                {row.cacheRead || row.cacheWrite ? (
                  <span className="flex flex-col gap-0.5">
                    {row.cacheRead && (
                      <span>
                        {t("ENTERPRISE.GLANCE.CACHE_READ", {
                          price: row.cacheRead,
                        })}
                      </span>
                    )}
                    {row.cacheWrite && (
                      <span>
                        {t("ENTERPRISE.GLANCE.CACHE_WRITE", {
                          price: row.cacheWrite,
                        })}
                      </span>
                    )}
                  </span>
                ) : (
                  fallback(row, "cache")
                )}
              </td>
              <td className={TD}>{t(UNIT_LABEL[row.unit])}</td>
              <td className={TD}>
                {row.updatedAt ? (
                  <time dateTime={row.updatedAt}>{row.updatedAt}</time>
                ) : (
                  <Link href={row.detailHref} className="matrix-link">
                    {t("ENTERPRISE.GLANCE.UPDATED_FALLBACK")}
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
