import type { VendorTheme } from "@/lib/config/vendor-registry";
import type { BlogCategory } from "@/lib/types";

export const BLOG_CATEGORIES: readonly BlogCategory[] = [
  "engineering",
  "product",
] as const;

const BLOG_CATEGORY_THEMES: Record<BlogCategory, VendorTheme> = {
  engineering: {
    bg: "bg-sky-500/5",
    border: "border-sky-500/20",
    text: "text-sky-700 dark:text-sky-300",
    tagBg: "bg-sky-500/10",
    tagBorder: "border-sky-500/20",
  },
  product: {
    bg: "bg-violet-500/5",
    border: "border-violet-500/20",
    text: "text-violet-700 dark:text-violet-300",
    tagBg: "bg-violet-500/10",
    tagBorder: "border-violet-500/20",
  },
};

export function getBlogTheme(category: BlogCategory): VendorTheme {
  return BLOG_CATEGORY_THEMES[category];
}
