"use client";

import { env } from "@/lib/config/env";
import { cn } from "@/lib/utils";
import Image from "next/image";

const appName = env.appName;

export function LogoImage(
  props: Omit<React.ComponentProps<typeof Image>, "src" | "alt"> & {
    alt?: string;
  },
) {
  const size = Number(props.width ?? 32);
  return (
    <Image
      src="/images/logo/logo.svg"
      alt={appName}
      width={32}
      height={32}
      {...props}
      style={{ width: size, height: size, ...props.style }}
      className={cn("rounded-full", props.className)}
    />
  );
}

export function CompanyName(props: { className?: string }) {
  // Two-tone split at the second capital ("FooBar"); a single-word name stays
  // whole in the foreground colour instead of rendering entirely muted.
  const inner = appName.slice(1).search(/[A-Z]/);
  const mid = inner === -1 ? appName.length : inner + 1;
  return (
    <span className={cn("font-bold tracking-tight", props.className)}>
      {appName.slice(0, mid).toUpperCase()}
      <span className="text-muted-foreground">
        {appName.slice(mid).toUpperCase()}
      </span>
    </span>
  );
}
