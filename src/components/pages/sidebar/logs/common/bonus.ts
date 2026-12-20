export function bonusParts(other: string) {
  try {
    const parts: unknown = JSON.parse(other)?.content_parts;
    if (!Array.isArray(parts)) return [];
    return parts.flatMap((part) => {
      const quota = part?.params?.quota;
      const label =
        part?.key === "New user sign-up bonus {{quota}}"
          ? ("CONSOLE.SIGNUP" as const)
          : part?.key === "Invitation code bonus {{quota}}" ||
              part?.key === "Bonus for inviting a user {{quota}}"
            ? ("CONSOLE.REWARD" as const)
            : null;
      if (!label || typeof quota !== "string") return [];
      return [
        {
          label,
          amount: quota.replace("＄", "$").replace(/(\.\d{2}\d*?)0+$/, "$1"),
        },
      ];
    });
  } catch {
    return [];
  }
}
