import { env } from "@/lib/config/env";
import { authUserId } from "@/hooks/auth/auth-hook";

// Never assign the old shared pool to a user: its owner is unknown.
export function singleDbPath(id = authUserId()) {
  if (!Number.isSafeInteger(id) || id < 0)
    throw new Error("Invalid local account");
  return `${env.appName.toLowerCase()}-account-${id}.sqlite`;
}
