export function retrySeconds(result: unknown) {
  if (
    !result ||
    typeof result !== "object" ||
    !("status" in result) ||
    result.status !== 429
  )
    return 0;
  const { headers, error } = result as {
    headers?: Headers;
    error?: { value?: { data?: { retry_after_seconds?: unknown } } };
  };
  for (const value of [
    error?.value?.data?.retry_after_seconds,
    headers instanceof Headers ? headers.get("retry-after") : null,
  ]) {
    if (
      (typeof value === "number" || typeof value === "string") &&
      Number.isSafeInteger(Number(value)) &&
      Number(value) > 0
    )
      return Number(value);
  }
  return 0;
}
