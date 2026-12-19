import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
const dir = new URL("../../public/i18n/", import.meta.url);
function flatten(
  value: Record<string, unknown>,
  prefix = "",
): [string, string][] {
  return Object.entries(value).flatMap(([key, v]) =>
    typeof v === "string"
      ? [[prefix + key, v]]
      : flatten(v as Record<string, unknown>, prefix + key + "."),
  );
}
const locales = readdirSync(dir).filter((f) => f.endsWith(".json"));
const en = new Map(
  flatten(JSON.parse(readFileSync(new URL("en.json", dir), "utf8"))),
);
test("all 18 locales have identical keys and valid ICU messages", () => {
  expect(locales).toHaveLength(18);
  for (const file of locales) {
    const messages = new Map(
      flatten(JSON.parse(readFileSync(new URL(file, dir), "utf8"))),
    );
    expect([...messages.keys()].sort()).toEqual([...en.keys()].sort());
    for (const [key, value] of messages) {
      try {
        new IntlMessageFormat(value, file.replace(".json", ""));
      } catch (e) {
        throw new Error(`${file}: ${key}: ${e}`);
      }
      if (
        key.startsWith("CHAT.DATA.") ||
        key.startsWith("CHAT.EXTENSIONS.") ||
        /CHAT.ATTACHMENT.(CATEGORY_|OFFICE_FAILED|LEGACY_OFFICE)/.test(key)
      ) {
        expect(value.trim().length).toBeGreaterThan(0);
        if (
          file !== "en.json" &&
          /PRIVACY_BODY|OFFICE_FAILED|LEGACY_OFFICE|CHAT\.EXTENSIONS\./.test(
            key,
          )
        )
          expect(value).not.toBe(en.get(key));
      }
    }
  }
});
