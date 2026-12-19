export function registryRemoteUrl(code: string): string | null {
  try {
    const config = JSON.parse(code);
    const rows = Object.values(config.mcpServers ?? {}) as {
      url?: unknown;
      command?: unknown;
    }[];
    const remote = rows.find(
      (row) =>
        !row.command &&
        typeof row.url === "string" &&
        row.url.startsWith("https://") &&
        !/[<>{}]/.test(row.url),
    );
    return typeof remote?.url === "string" ? remote.url : null;
  } catch {
    return null;
  }
}
