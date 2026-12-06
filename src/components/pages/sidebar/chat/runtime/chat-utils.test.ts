import { expect, test } from "bun:test";
import { resolveTextMime } from "./chat-utils";
test("known attachment extensions override misleading OS media types", () => {
  expect(
    resolveTextMime(
      new File(["const n = 1"], "sample.ts", { type: "video/mp2t" }),
    ),
  ).toBe("text/plain");
  expect(
    resolveTextMime(
      new File(["x"], "sample.csv", { type: "application/vnd.ms-excel" }),
    ),
  ).toBe("text/csv");
  expect(resolveTextMime(new File([], "sample.pdf"))).toBe("application/pdf");
  expect(resolveTextMime(new File([], "sample.png"))).toBe("image/png");
});
