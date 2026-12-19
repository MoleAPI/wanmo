import { expect, test } from "bun:test";
import { roleImportKind } from "./role-import-kind";

test("character JSON must not be accepted as a preset just because it has a name", () => {
  expect(
    roleImportKind({
      name: "Example",
      description: "A role",
      first_mes: "Hello",
    }),
  ).toBe("character");
  expect(
    roleImportKind({ spec: "chara_card_v2", data: { name: "Example" } }),
  ).toBe("character");
  expect(
    roleImportKind({ name: "Example", promptTemplate: "{{prompt}}" }),
  ).toBe("preset");
  expect(roleImportKind({ name: "Example", characterIds: [] })).toBe("card");
  expect(roleImportKind(null)).toBe("character");
});
