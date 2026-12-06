"use client";

import {
  ALIAS_LOADERS,
  VENDOR_LOADERS,
  type IconComponent,
  type IconLoader,
} from "@/lib/config/vendor-registry";
import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

const LOADERS: Record<string, IconLoader> = {
  ...VENDOR_LOADERS,
  ...ALIAS_LOADERS,
};

const cache = new Map<string, IconComponent>();

function getIcon(vendor: string, color: boolean): IconComponent | null {
  const cacheKey = `${color ? "color" : "mono"}:${vendor}`;
  const hit = cache.get(cacheKey);
  if (hit) return hit;

  const normalized = vendor.toLowerCase();
  const key = Object.keys(LOADERS).find((k) => normalized.includes(k));
  if (!key) return null;

  const load = LOADERS[key];
  // A brand without a colour mark keeps its mono one, drawn in currentColor.
  const loader: IconLoader = color
    ? () =>
        load().then((mod) => ({ default: mod.default.Color ?? mod.default }))
    : load;
  const Icon: IconComponent = dynamic(loader, {
    loading: () => (
      <span className="bg-muted/50 inline-block size-full rounded-sm" />
    ),
  });
  cache.set(cacheKey, Icon);
  return Icon;
}

type VendorIconProps = {
  vendor: string;
  size?: number;
  className?: string;
  /** The brand's official colour mark where lobehub ships one. */
  color?: boolean;
};

export function VendorIcon(props: VendorIconProps) {
  const size = props.size ?? 20;
  // Rendering the lazy icon before mount is an element-type mismatch (React #418).
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  // eslint-disable-next-line react-hooks/static-components -- icon component is cached in module-scope cache keyed by vendor, referentially stable across renders
  const Icon = mounted ? getIcon(props.vendor, props.color ?? false) : null;

  if (!Icon) {
    return (
      <span
        className={`bg-muted text-muted-foreground inline-flex shrink-0 items-center justify-center rounded font-mono text-[10px] font-bold ${props.className ?? ""}`}
        style={{ width: size, height: size }}
      >
        {props.vendor.charAt(0).toUpperCase()}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${props.className ?? ""}`}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line react-hooks/static-components -- Icon is cached in module-scope cache, referentially stable */}
      <Icon size={size} />
    </span>
  );
}
