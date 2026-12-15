// Directory badges and text links, rendered in the footer and on /listed-on
// (the light page for checkers that refuse the full home page). A listing
// belongs to one product on one domain, so the lists start empty: add an entry
// only for a directory that actually lists this site, with the badge image
// stored under public/images/badges/.
export type FooterBadge = {
  href: string;
  src: string;
  name: string;
  width: number;
  liveFrom?: string;
  verified?: boolean;
  lightBg?: boolean;
  data?: Record<`data-${string}`, string>;
  // Exact alt text, for the few verifiers that match on it.
  alt?: string;
  // A followed link, only for directories that delist on a nofollow badge.
  follow?: boolean;
};

export type FooterTextLink = {
  href: string;
  label: string;
  follow?: boolean;
};

export const FOOTER_BADGES: FooterBadge[] = [];

export const FOOTER_TEXT_LINKS: FooterTextLink[] = [];
