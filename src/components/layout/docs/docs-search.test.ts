import { expect, test } from "bun:test";
import { DOCS_REGISTRY } from "@/i18n/registry";
import { docsSearchRecommendations } from "./docs-navigation";

test("every search recommendation has a registered document route", () => {
  const routes = DOCS_REGISTRY.map((doc) => JSON.stringify(doc.path));
  expect(docsSearchRecommendations.map((group) => group.items.length)).toEqual([
    4, 3, 3,
  ]);
  for (const group of docsSearchRecommendations) {
    for (const item of group.items) {
      expect(routes).toContain(JSON.stringify(item.href));
    }
  }
});
