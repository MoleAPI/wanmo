import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { IntlMessageFormat } from "intl-messageformat";

const directory = join(import.meta.dir, "../../public/i18n");
const locales = readdirSync(directory).filter((f) => f.endsWith(".json"));
const load = (file: string) =>
  JSON.parse(readFileSync(join(directory, file), "utf8"));
const leaves = (node: Record<string, unknown>, prefix = ""): string[] =>
  Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string"
      ? [prefix + key]
      : leaves(value as Record<string, unknown>, prefix + key + "."),
  );
const english = load("en.json");

test("all 18 locales retain full key parity", () => {
  expect(locales).toHaveLength(18);
  for (const file of locales)
    expect(leaves(load(file)).sort()).toEqual(leaves(english).sort());
});
for (const file of locales)
  test(`${file}: inline API copy has valid ICU and identical placeholders`, () => {
    const validate = (node: Record<string, unknown>) => {
      for (const value of Object.values(node)) {
        if (typeof value === "string")
          new IntlMessageFormat(value, file.replace(".json", ""));
        else validate(value as Record<string, unknown>);
      }
    };
    expect(() => validate(load(file))).not.toThrow();
    const messages = load(file).MODEL_API_TEST;
    expect(Object.keys(messages).sort()).toEqual(
      Object.keys(english.MODEL_API_TEST).sort(),
    );
    for (const [key, value] of Object.entries(messages)) {
      const message = value as string;
      expect(
        [...message.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort(),
      ).toEqual(
        [...english.MODEL_API_TEST[key].matchAll(/\{(\w+)\}/g)]
          .map((m: string[]) => m[1])
          .sort(),
      );
      expect(
        new IntlMessageFormat(message, file.replace(".json", "")).format({
          count: 2,
          dimensions: 1536,
          input: 1,
          output: 2,
        }),
      ).toBeString();
    }
  });
