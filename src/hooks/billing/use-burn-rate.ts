"use client";

import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useDashboardQuotaQuery } from "@/hooks/billing/dashboard-hook";
import { quotaToDollars } from "@/lib/config/constants";
import { BURN_RATE_WINDOW_DAYS, burnRateWindow } from "@/store/dashboard-store";

export type BurnRate =
  | { available: false }
  | { available: true; dollarsPerDay: number; daysRemaining: number };

/**
 * Projects how long the current balance lasts from recent spend. Any missing,
 * empty or zero-spend window yields `available: false` so callers render
 * nothing rather than an Infinity/NaN runway.
 */
export function useBurnRate(
  balanceQuota: number | undefined,
  days = BURN_RATE_WINDOW_DAYS,
): BurnRate {
  const isLoggedIn = !!useAuthQuery().data;
  const quotaQuery = useDashboardQuotaQuery(burnRateWindow(days), {
    enabled: isLoggedIn,
  });

  const rows = quotaQuery.data ?? [];
  if (!isLoggedIn || quotaQuery.isError || rows.length === 0) {
    return { available: false };
  }

  return estimateBurnRate(rows, balanceQuota, days);
}

export function estimateBurnRate(
  rows: readonly { created_at: number; quota: number }[],
  balanceQuota: number | undefined,
  days = BURN_RATE_WINDOW_DAYS,
): BurnRate {
  // Match the UTC buckets used by burnRateWindow; multiple models in a day are one sample.
  const paidDays = new Set<number>();
  let spentQuota = 0;
  for (const row of rows) {
    if (row.quota > 0 && row.created_at > 0) {
      paidDays.add(Math.floor(row.created_at / 86400));
      spentQuota += row.quota;
    }
  }
  if (paidDays.size < 3) return { available: false };
  const dollarsPerDay = quotaToDollars(spentQuota) / days;
  const balance = quotaToDollars(balanceQuota ?? 0);

  if (!Number.isFinite(dollarsPerDay) || dollarsPerDay <= 0 || balance <= 0) {
    return { available: false };
  }

  const remaining = balance / dollarsPerDay;
  if (!Number.isFinite(remaining) || remaining > 90)
    return { available: false };
  return {
    available: true,
    dollarsPerDay,
    daysRemaining: Math.floor(remaining),
  };
}
