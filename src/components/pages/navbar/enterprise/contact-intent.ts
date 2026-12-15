import type {
  EnterpriseCta,
  EnterpriseInterest,
} from "@/lib/enterprise/contact-payload";

/**
 * What a page CTA carries into the inquiry form: where the visitor clicked
 * and which requirement to tick for them. Held in memory only, never in the
 * URL or in browser storage.
 */
export type InquirySelection = {
  cta: EnterpriseCta;
  interests: EnterpriseInterest[];
  /** True once the visitor has ticked or unticked a requirement themselves. */
  interestsEdited: boolean;
};

export const INITIAL_INQUIRY_SELECTION: InquirySelection = {
  cta: "direct",
  interests: [],
  interestsEdited: false,
};

/**
 * A CTA click. The latest CTA is always recorded; its requirement is
 * pre-selected only while the visitor has not chosen any themselves, so a
 * later click never overwrites what they edited.
 */
export function applyCtaIntent(
  selection: InquirySelection,
  intent: { cta: EnterpriseCta; interest?: EnterpriseInterest },
): InquirySelection {
  return {
    ...selection,
    cta: intent.cta,
    interests:
      selection.interestsEdited || !intent.interest
        ? selection.interests
        : [intent.interest],
  };
}

/** The visitor ticking or unticking a requirement by hand. */
export function toggleInterest(
  selection: InquirySelection,
  interest: EnterpriseInterest,
): InquirySelection {
  return {
    ...selection,
    interestsEdited: true,
    interests: selection.interests.includes(interest)
      ? selection.interests.filter((item) => item !== interest)
      : [...selection.interests, interest],
  };
}
