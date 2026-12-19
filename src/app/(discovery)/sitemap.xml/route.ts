import { SITEMAP_NAMES } from "@/i18n/registry";
import { env } from "@/lib/config/env";

export const dynamic = "force-dynamic";

export function GET() {
  if (env.siteNoindex)
    return new Response(null, { status: 404, headers: env.siteNoindexHeaders });
  const locations = SITEMAP_NAMES.map(
    (name) =>
      `<sitemap><loc>${env.siteOrigin}/sitemaps/${name}.xml</loc></sitemap>`,
  );
  return new Response(
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...locations,
      "</sitemapindex>",
    ].join("\n"),
    {
      headers: {
        ...env.siteNoindexHeaders,
        "Cache-Control": "public, max-age=300",
        "Content-Type": "application/xml; charset=utf-8",
      },
    },
  );
}
