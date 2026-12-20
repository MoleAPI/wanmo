export function commissionRate(personal?: number, standard?: number) {
  const rate = personal ?? standard;
  return typeof rate === "number" && Number.isFinite(rate) && rate > 0
    ? rate
    : undefined;
}
