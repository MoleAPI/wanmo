export function guideSearchKey(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_.-]+/gu, "");
}

export function matchesGuide(name: string, slug: string, query: string) {
  const key = guideSearchKey(query);
  return (
    guideSearchKey(name).includes(key) ||
    guideSearchKey(slug).includes(key) ||
    (slug === "openwork" && "openworkai".includes(key))
  );
}
