import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { IntlMessageFormat } from "intl-messageformat";

const dir = join(import.meta.dir, "../../public/i18n");
const locales = readdirSync(dir).filter((name) => name.endsWith(".json"));
type Tree = { [key: string]: Tree | string };
function leaves(tree: Tree, prefix = ""): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "string" ? [[path, value]] : leaves(value, path);
  });
}
const load = (file: string) =>
  new Map(leaves(JSON.parse(readFileSync(join(dir, file), "utf8"))));
const en = load("en.json");
const keys = [...en.keys()].filter(
  (key) =>
    key.startsWith("BILLING.PARTNER.") ||
    key.startsWith("BILLING.PAYMENT_METHOD.") ||
    key.startsWith("PRICING.BRIDGE.") ||
    [
      "CONSOLE.LOGIN_CONTINUE",
      "CONSOLE.RENEWAL",
      "CONSOLE.AMOUNT_RANGE",
      "BILLING.TOPUP.BONUS_SUMMARY",
      "PRICING.CARD.CREDIT_MONTH",
      "PRICING.CARD.REFILL",
      "PRICING.CARD.MULTIPLIER",
      "PRICING.CARD.ALL_MODELS",
    ].includes(key),
);

test("billing copy covers all 18 locales with valid ICU and localized prose", () => {
  expect(locales).toHaveLength(18);
  for (const locale of locales) {
    const messages = load(locale);
    for (const key of keys) {
      const message = messages.get(key);
      expect(message?.trim()).toBeTruthy();
      expect(() =>
        new IntlMessageFormat(message, locale.replace(".json", "")).format({
          min: "$5",
          max: "$10,000",
          step: "$1",
          percent: 5,
          threshold: "$1,000",
          amount: "$1,050",
          mult: 2,
          paid: "$20",
          credit: "$40",
          period: "week",
        }),
      ).not.toThrow();
      if (
        locale !== "en.json" &&
        !/\.(ALIPAY|WECHAT|PAYPAL|DIGISTORE|CRYPTO)(?:_SHORT)?$/.test(key)
      ) {
        expect(message).not.toBe(en.get(key));
      }
    }
    expect(messages.get("BILLING.PAYMENT_METHOD.CARD")).not.toMatch(
      /alipay|支付宝|支付寶/i,
    );
  }
});
