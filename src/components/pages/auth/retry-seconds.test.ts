import { expect, test } from "bun:test";
import { retrySeconds } from "./retry-seconds";
test("rate limits accept a numeric delay only on 429", () => {
  const result = { status: 429, headers: new Headers({ "retry-after": "42" }) };
  expect(retrySeconds(result)).toBe(42);
  expect(
    retrySeconds({
      ...result,
      error: { value: { data: { retry_after_seconds: 31 } } },
    }),
  ).toBe(31);
  expect(retrySeconds({ ...result, status: 400 })).toBe(0);
  expect(retrySeconds({ status: 429 })).toBe(0);
});
