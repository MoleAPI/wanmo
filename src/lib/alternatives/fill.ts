/**
 * Replace `{name}` placeholders. Copy crosses the server/client boundary as
 * plain strings, so templates are filled where they render. Kept in its own
 * module so a client component can import it without the page content.
 */
export function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : match,
  );
}
