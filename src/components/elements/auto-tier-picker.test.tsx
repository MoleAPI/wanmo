import { expect, test } from "bun:test";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import en from "../../../public/i18n/en.json";
import { AutoTierPicker } from "./auto-tier-picker";

const free = {
  model_name: "demo:free",
  auto_prices: { "auto-free": { tier: "free", ratio: 0 } },
};
const render = (models: unknown[], value = "") =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={{ AUTO_TIER: en.AUTO_TIER }}>
      <AutoTierPicker models={models} value={value} onChange={() => {}} />
    </NextIntlClientProvider>,
  );

test("the free tier shows only when a free model exists or it is selected", () => {
  const label = `>${en.AUTO_TIER["auto-free"]}<`;
  expect(render([])).not.toContain(label);
  expect(render([])).toContain(en.AUTO_TIER["auto-official"]);
  expect(render([free])).toContain(label);
  expect(render([], "auto-free")).toContain(label);
});
