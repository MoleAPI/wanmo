import { expect, test } from "bun:test";
import { docImageWidth } from "./doc-image-size";

test("image widths follow pixel size and aspect ratio", () => {
  expect(docImageWidth(320, 240)).toBe(320);
  expect(docImageWidth(640, 600)).toBe(440);
  expect(docImageWidth(900, 1200)).toBe(440);
  expect(docImageWidth(900, 600)).toBe(672);
  expect(docImageWidth(1200, 800)).toBe(672);
  expect(docImageWidth(1400, 1800)).toBe("100%");
  expect(docImageWidth(600, 300)).toBe("100%");
});
