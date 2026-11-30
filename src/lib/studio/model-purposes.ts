import type { PricingCatalogModel } from "@/openapi";

export const PURPOSES = {
  image: ["product", "poster", "portrait", "illustration", "edit"],
  video: ["productVideo", "narrative", "interface", "establishing"],
} as const;
export type ModelPurpose = (typeof PURPOSES)[keyof typeof PURPOSES][number];
const CATEGORY_MATCH = {
  product: /^(product|ecommerce|product-photography)$/i,
  poster: /^(poster|typography|text-rendering)$/i,
  portrait: /^(portrait|portraiture)$/i,
  illustration: /^(illustration|concept-art)$/i,
  edit: /^(editing|image-editing|inpainting)$/i,
  productVideo: /^(product|product-showcase)$/i,
  narrative: /^(narrative|portrait|storytelling)$/i,
  interface: /^(interface|ui-demo)$/i,
  establishing: /^(establishing|landscape|b-roll)$/i,
};

/** Purpose is a catalog label, never inferred from a model name or example. */
export function modelPurposes(
  model: Pick<PricingCatalogModel, "metadata">,
  kind: "image" | "video",
): ModelPurpose[] {
  return PURPOSES[kind].filter((purpose) =>
    model.metadata?.categories?.some((category) =>
      CATEGORY_MATCH[purpose].test(category),
    ),
  );
}
