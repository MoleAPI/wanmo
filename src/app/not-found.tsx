import { NotFoundCard } from "@/components/elements/feedback/not-found-card";
import { NextIntlClientProvider } from "next-intl";
import { routing } from "@/i18n/routing";
import { headers } from "next/headers";
import "./globals.css";

export default async function GlobalNotFound() {
  const requested = (await headers()).get("x-next-intl-locale");
  const locale =
    routing.locales.find((l) => l === requested) ?? routing.defaultLocale;
  const { default: messages } = await import(
    `../../public/i18n/${locale}.json`
  );
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider
          locale={locale}
          messages={{
            MAIN: messages.MAIN,
            NAV: messages.NAV,
            DOCS: messages.DOCS,
          }}
          timeZone="UTC"
        >
          <NotFoundCard fullScreen />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
