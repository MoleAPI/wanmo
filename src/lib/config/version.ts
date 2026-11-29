// Pure helpers behind env.appVersion / env.gitSha, kept apart from env.ts so the
// tests do not need the required NEXT_PUBLIC_* vars to import them.

// One leading "v", whatever the source wrote ("0.1.0-dev.1", "v0.1.0-dev.1" or
// "vv0.1.0"). Empty input stays empty so the caller's fallback can apply.
export function formatAppVersion(raw: string | undefined): string {
  const bare = raw?.trim().replace(/^v+/i, "") ?? "";
  return bare ? `v${bare}` : "";
}

export function resolveAppVersion(
  override: string | undefined,
  packageVersion: string,
): string {
  return formatAppVersion(override?.trim() || packageVersion);
}

export function resolveGitSha(raw: string | undefined): string {
  return raw?.trim().slice(0, 7) || "";
}
