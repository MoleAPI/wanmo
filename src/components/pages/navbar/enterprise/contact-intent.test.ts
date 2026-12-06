import { describe, expect, test } from "bun:test";
import {
  applyCtaIntent,
  INITIAL_INQUIRY_SELECTION,
  toggleInterest,
} from "./contact-intent";
import { enterpriseModelCount } from "./model-count";

describe("CTA intent", () => {
  test("a CTA records its position and pre-selects its requirement", () => {
    expect(
      applyCtaIntent(INITIAL_INQUIRY_SELECTION, {
        cta: "hero",
        interest: "volume_pricing",
      }),
    ).toEqual({
      cta: "hero",
      interests: ["volume_pricing"],
      interestsEdited: false,
    });
  });

  test("a second CTA replaces an untouched pre-selection", () => {
    const first = applyCtaIntent(INITIAL_INQUIRY_SELECTION, {
      cta: "hero",
      interest: "volume_pricing",
    });
    expect(
      applyCtaIntent(first, { cta: "pricing", interest: "dedicated_pool" }),
    ).toEqual({
      cta: "pricing",
      interests: ["dedicated_pool"],
      interestsEdited: false,
    });
  });

  test("a CTA never overwrites interests the visitor edited", () => {
    const edited = toggleInterest(
      toggleInterest(INITIAL_INQUIRY_SELECTION, "support"),
      "invoice_contract",
    );
    expect(
      applyCtaIntent(edited, { cta: "pricing", interest: "dedicated_pool" }),
    ).toEqual({
      cta: "pricing",
      interests: ["support", "invoice_contract"],
      interestsEdited: true,
    });
  });

  test("clearing every box by hand also counts as an edit", () => {
    const preselected = applyCtaIntent(INITIAL_INQUIRY_SELECTION, {
      cta: "hero",
      interest: "volume_pricing",
    });
    const cleared = toggleInterest(preselected, "volume_pricing");
    expect(cleared.interests).toEqual([]);
    expect(
      applyCtaIntent(cleared, { cta: "pricing", interest: "dedicated_pool" })
        .interests,
    ).toEqual([]);
  });

  test("a CTA without a requirement only records where it was clicked", () => {
    const preselected = applyCtaIntent(INITIAL_INQUIRY_SELECTION, {
      cta: "pricing",
      interest: "dedicated_pool",
    });
    expect(applyCtaIntent(preselected, { cta: "teams" })).toEqual({
      cta: "teams",
      interests: ["dedicated_pool"],
      interestsEdited: false,
    });
  });

  test("the selection is never mutated", () => {
    const before = structuredClone(INITIAL_INQUIRY_SELECTION);
    toggleInterest(INITIAL_INQUIRY_SELECTION, "support");
    applyCtaIntent(INITIAL_INQUIRY_SELECTION, {
      cta: "hero",
      interest: "other",
    });
    expect(INITIAL_INQUIRY_SELECTION).toEqual(before);
  });
});

describe("enterpriseModelCount", () => {
  test("the count is the live catalog's own number, with no baseline", () => {
    for (const live of [1, 86, 87, 140, 412])
      expect(enterpriseModelCount(live)).toEqual({
        countKind: "known",
        count: String(live),
      });
  });

  test("an unknown count drops the number", () => {
    for (const value of [undefined, null, 0, -3, Number.NaN, 12.5])
      expect(enterpriseModelCount(value)).toEqual({
        countKind: "multiple",
        count: "",
      });
  });
});
