import { expect, test } from "bun:test";
import { modelPurposes } from "./model-purposes";

test("purpose badges require explicit catalog categories", () => {
  expect(modelPurposes({}, "image")).toEqual([]);
  expect(
    modelPurposes(
      { metadata: { categories: ["product", "portrait", "unknown"] } },
      "image",
    ),
  ).toEqual(["product", "portrait"]);
  expect(
    modelPurposes(
      { metadata: { categories: ["typography", "image-editing"] } },
      "video",
    ),
  ).toEqual([]);
  expect(
    modelPurposes({ metadata: { categories: ["ui-demo", "b-roll"] } }, "video"),
  ).toEqual(["interface", "establishing"]);
});
