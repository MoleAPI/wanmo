// The gateway's /api/status gains project_version, upstream_version and
// upstream_repo in the versioning spec. src/openapi.ts is Orval output and does
// not carry them until `bun openapi` runs against a gateway that serves them,
// so this narrow reader accepts any payload and returns only non-empty strings.
// Delete it in favour of the generated StatusData fields after that regen.
export type StatusVersionFields = {
  project_version?: string;
  upstream_version?: string;
  upstream_repo?: string;
};

const KEYS = ["project_version", "upstream_version", "upstream_repo"] as const;

export function readStatusVersionFields(status: unknown): StatusVersionFields {
  if (typeof status !== "object" || status === null) return {};
  const fields: StatusVersionFields = {};
  for (const key of KEYS) {
    const value: unknown = Reflect.get(status, key);
    if (typeof value === "string" && value.trim()) fields[key] = value.trim();
  }
  return fields;
}
