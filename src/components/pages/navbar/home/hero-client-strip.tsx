import { GuideIcon } from "@/components/pages/docs/guide-icon";
import { Link } from "@/i18n/navigation";
import { heroStripClients } from "./featured-clients";

/**
 * Charter 4.4 / critic v2 P1-4: the six high-intent clients
 * (`HERO_STRIP_SLUGS`) as a static, borderless grid, two columns on phones and
 * three from `sm`, so every icon and name is whole at 375px and 1280px (the
 * old marquee stopped on half a logo). Each cell is a 16px icon, the client
 * name and the protocol it speaks, linking to its real setup guide.
 */
export function HeroClientStrip() {
  const clients = heroStripClients();
  if (clients.length === 0) return null;

  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
      {clients.map(({ name, guide, protocol }) => (
        <li key={guide.slug} className="min-w-0">
          <Link
            href={guide.href}
            prefetch={false}
            className="text-muted-foreground hover:text-foreground flex min-w-0 items-center gap-2 rounded-md text-sm transition-colors"
          >
            <GuideIcon
              iconKey={guide.iconKey}
              logoSrc={guide.logoSrc}
              logoMono={guide.logoMono}
              accentClass="text-current"
              mono
              size={16}
            />
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="text-foreground truncate">{name}</span>
              <span className="text-muted-foreground truncate text-xs">
                {protocol}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
