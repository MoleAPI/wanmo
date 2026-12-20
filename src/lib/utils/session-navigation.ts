import { pathnames, privateRoutes } from "@/i18n/routing";

// The guest database cannot open an account's local conversation.
export function reloadAfterLogout(
  location: Pick<Location, "pathname" | "reload" | "replace"> = window.location,
) {
  const match = location.pathname.match(/^\/([^/]+)(\/[^/]+)\/([^/]+)\/?$/);
  if (match) {
    const [, locale, parent, id] = match;
    const paths = (
      route: "/chat" | (typeof privateRoutes.publicChildren)[number],
    ) => [route, ...Object.values(pathnames[route])].map(encodeURI);
    if (
      paths("/chat").includes(parent) &&
      !privateRoutes.publicChildren.some((route) =>
        paths(route).includes(parent + "/" + id),
      )
    )
      return location.replace(`/${locale}${parent}`);
  }
  location.reload();
}
