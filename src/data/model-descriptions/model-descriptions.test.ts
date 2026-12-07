import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { LOCALES } from "@/lib/config/constants";
import en from "./en.json";

test("audited English source retains all 87 exact entries", () => {
  expect(Object.keys(en)).toHaveLength(87);
  expect(createHash("sha256").update(JSON.stringify(en)).digest("hex")).toBe(
    "ed6c3fb7f1442c00bb8e5e6303b3458cd1c0a25d09291e33d9ff595d8675cd72",
  );
});

test("exactly 18 server locale stores are present", () => {
  expect(
    readdirSync(import.meta.dir)
      .filter((file) => file.endsWith(".json"))
      .sort(),
  ).toEqual(LOCALES.map((locale) => `${locale}.json`).sort());
});

for (const locale of LOCALES) {
  test(`${locale}: complete descriptions remain local, plain text and translated`, () => {
    const descriptions: Record<string, string> = JSON.parse(
      readFileSync(`${import.meta.dir}/${locale}.json`, "utf8"),
    );
    expect(Object.keys(descriptions).sort()).toEqual(Object.keys(en).sort());
    const clientDictionary = readFileSync(`public/i18n/${locale}.json`, "utf8");
    for (const [model, text] of Object.entries(descriptions)) {
      expect(typeof text).toBe("string");
      expect(text.trim().length).toBeGreaterThan(30);
      expect(text).not.toMatch(
        /https?:|www\.|<[^>]*>|[\u0000-\u0008\u000b\u000c\u000e-\u001f]/i,
      );
      expect(clientDictionary).not.toContain(JSON.stringify(text));
      if (locale !== "en") expect(text).not.toBe(en[model as keyof typeof en]);
    }
  });
}
