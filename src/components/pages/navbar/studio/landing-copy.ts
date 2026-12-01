import { APP_VALUES, type TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";
import type { StudioMediaType } from "@/lib/studio/demo-manifest";
import type { StudioFaqEntry } from "@/lib/studio/seo";

type Translate = (
  key: TranslationKey,
  values?: Record<string, string | number>,
) => string;

type FaqKey = { q: TranslationKey; a: TranslationKey; icon: IconName };

// Literal key tables, so every key is type checked against en.json.
const FAQ_KEYS: Record<StudioMediaType, readonly FaqKey[]> = {
  image: [
    {
      q: "STUDIO.AI_IMAGE.FAQ.Q1",
      a: "STUDIO.AI_IMAGE.FAQ.A1",
      icon: "dollar-sign",
    },
    { q: "STUDIO.AI_IMAGE.FAQ.Q2", a: "STUDIO.AI_IMAGE.FAQ.A2", icon: "code" },
    {
      q: "STUDIO.AI_IMAGE.FAQ.Q3",
      a: "STUDIO.AI_IMAGE.FAQ.A3",
      icon: "pencil",
    },
    {
      q: "STUDIO.AI_IMAGE.FAQ.Q4",
      a: "STUDIO.AI_IMAGE.FAQ.A4",
      icon: "shield-check",
    },
    { q: "STUDIO.AI_IMAGE.FAQ.Q5", a: "STUDIO.AI_IMAGE.FAQ.A5", icon: "user" },
  ],
  video: [
    {
      q: "STUDIO.AI_VIDEO.FAQ.Q1",
      a: "STUDIO.AI_VIDEO.FAQ.A1",
      icon: "dollar-sign",
    },
    { q: "STUDIO.AI_VIDEO.FAQ.Q2", a: "STUDIO.AI_VIDEO.FAQ.A2", icon: "code" },
    { q: "STUDIO.AI_VIDEO.FAQ.Q3", a: "STUDIO.AI_VIDEO.FAQ.A3", icon: "clock" },
    { q: "STUDIO.AI_VIDEO.FAQ.Q4", a: "STUDIO.AI_VIDEO.FAQ.A4", icon: "image" },
    {
      q: "STUDIO.AI_VIDEO.FAQ.Q5",
      a: "STUDIO.AI_VIDEO.FAQ.A5",
      icon: "sparkles",
    },
  ],
};

export type StudioFaqItem = StudioFaqEntry & { icon: IconName };

/** The FAQ a landing page renders. Its JSON-LD is built from this array. */
export function studioFaqItems(
  t: Translate,
  mediaType: StudioMediaType,
): StudioFaqItem[] {
  return FAQ_KEYS[mediaType].map((entry) => ({
    question: t(entry.q, APP_VALUES),
    answer: t(entry.a, APP_VALUES),
    icon: entry.icon,
  }));
}

export const LANDING_KEYS = {
  image: {
    h1: "STUDIO.AI_IMAGE.H1",
    lead: "STUDIO.AI_IMAGE.LEAD",
    gallery: "STUDIO.AI_IMAGE.GALLERY_TITLE",
    breadcrumb: "STUDIO.AI_IMAGE.BREADCRUMB",
    title: "STUDIO.AI_IMAGE.META.TITLE",
    description: "STUDIO.AI_IMAGE.META.DESCRIPTION",
    keywords: "STUDIO.AI_IMAGE.META.KEYWORDS",
  },
  video: {
    h1: "STUDIO.AI_VIDEO.H1",
    lead: "STUDIO.AI_VIDEO.LEAD",
    gallery: "STUDIO.AI_VIDEO.GALLERY_TITLE",
    breadcrumb: "STUDIO.AI_VIDEO.BREADCRUMB",
    title: "STUDIO.AI_VIDEO.META.TITLE",
    description: "STUDIO.AI_VIDEO.META.DESCRIPTION",
    keywords: "STUDIO.AI_VIDEO.META.KEYWORDS",
  },
} as const satisfies Record<StudioMediaType, Record<string, TranslationKey>>;

type UnitKey = { icon: IconName; title: TranslationKey; body: TranslationKey };

const UNIT_IMAGE: UnitKey = {
  icon: "image",
  title: "STUDIO.LANDING.UNIT_IMAGE_TITLE",
  body: "STUDIO.LANDING.UNIT_IMAGE_BODY",
};
const UNIT_CALL: UnitKey = {
  icon: "tag",
  title: "STUDIO.LANDING.UNIT_CALL_TITLE",
  body: "STUDIO.LANDING.UNIT_CALL_BODY",
};
const UNIT_TOKENS: UnitKey = {
  icon: "hash",
  title: "STUDIO.LANDING.UNIT_TOKENS_TITLE",
  body: "STUDIO.LANDING.UNIT_TOKENS_BODY",
};

/** The catalog's billing units that apply to each kind of model. */
export const BILLING_UNITS: Record<StudioMediaType, readonly UnitKey[]> = {
  image: [UNIT_IMAGE, UNIT_TOKENS, UNIT_CALL],
  video: [UNIT_CALL, UNIT_TOKENS],
};
