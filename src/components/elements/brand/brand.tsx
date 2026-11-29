"use client";

import { env } from "@/lib/config/env";
import { cn } from "@/lib/utils";
import type { CSSProperties } from "react";

const appName = env.appName;

const WANMO_WORDMARK_PATH =
  "M234.0 65.0 L234.1 61.0 L234.6 58.4 L235.9 54.4 L237.7 50.9 L239.9 47.8 L242.6 45.1 L244.8 43.3 L248.8 41.1 L254.0 39.3 L257.1 38.9 L261.5 38.9 L264.6 39.3 L267.7 40.1 L269.9 41.1 L273.0 43.0 L273.3 42.5 L273.3 40.3 L273.8 39.9 L287.9 40.0 L288.1 40.3 L288.2 85.2 L288.1 88.7 L287.9 89.0 L273.8 89.0 L273.3 88.7 L273.3 86.5 L273.0 85.9 L270.8 87.5 L268.1 88.8 L265.5 89.7 L262.8 90.1 L256.2 90.1 L253.6 89.7 L249.6 88.4 L247.0 87.1 L243.0 84.4 L240.6 82.1 L238.5 79.5 L236.4 75.9 L235.0 72.4 L234.1 68.5Z M293.7 57.9 L293.8 40.3 L294.1 40.0 L308.2 40.0 L308.4 40.3 L308.4 43.0 L308.6 43.2 L310.8 41.5 L313.4 40.2 L316.1 39.3 L319.6 38.8 L323.1 38.9 L325.8 39.3 L328.8 40.2 L331.5 41.5 L334.6 43.6 L337.3 46.5 L339.6 50.4 L340.8 54.4 L341.3 58.4 L341.3 84.8 L341.2 88.7 L340.7 89.0 L326.6 89.0 L326.3 88.7 L326.2 61.0 L325.9 58.4 L324.5 55.7 L323.1 54.3 L321.8 53.4 L318.7 52.6 L316.1 52.6 L313.0 53.4 L311.0 54.8 L309.3 57.0 L308.5 59.7 L308.4 88.7 L307.7 89.0 L294.1 89.0 L293.7 88.7Z M346.4 88.7 L346.5 40.3 L346.9 39.9 L360.5 40.0 L361.1 40.3 L361.1 42.5 L361.4 43.1 L364.0 41.0 L366.7 39.8 L370.6 38.9 L374.6 38.9 L377.2 39.3 L380.8 40.5 L383.8 42.4 L386.5 44.8 L390.0 41.9 L391.3 41.1 L396.2 39.3 L399.2 38.9 L402.3 38.9 L405.4 39.3 L408.5 40.1 L412.0 41.9 L414.5 43.8 L416.5 46.0 L418.8 50.0 L419.7 52.6 L420.1 55.3 L420.3 68.9 L420.3 88.7 L419.9 89.0 L405.8 89.0 L405.6 88.7 L405.6 60.1 L405.1 57.5 L404.2 55.7 L403.1 54.4 L401.9 53.5 L400.6 52.9 L397.9 52.6 L394.8 53.4 L393.5 54.2 L392.1 55.7 L391.2 57.5 L390.8 59.7 L390.7 88.7 L390.4 89.0 L376.4 89.0 L376.1 88.7 L376.1 60.1 L375.6 57.5 L374.4 55.3 L372.8 53.8 L372.0 53.3 L371.1 53.0 L368.9 52.6 L366.2 52.9 L364.5 53.8 L362.7 55.5 L361.8 57.0 L361.2 59.2 L361.2 88.7 L360.5 89.0 L346.9 89.0Z M423.2 64.5 L423.7 59.2 L425.0 54.8 L427.3 50.4 L430.6 46.5 L434.4 43.3 L436.6 42.0 L439.7 40.6 L444.6 39.3 L447.2 38.9 L450.7 38.8 L456.9 39.7 L460.8 41.1 L464.8 43.3 L469.2 47.0 L472.0 50.4 L474.6 55.7 L475.9 61.0 L476.0 65.8 L475.5 70.7 L473.8 75.5 L471.5 79.5 L467.9 83.5 L464.4 86.2 L462.2 87.4 L458.6 88.9 L452.9 90.1 L448.5 90.3 L443.7 89.7 L438.4 88.0 L433.1 84.9 L430.6 82.6 L428.2 79.9 L425.6 75.5 L423.8 70.2Z M148.2 40.3 L148.4 39.9 L154.2 39.9 L163.4 39.9 L164.2 40.3 L174.4 69.5 L175.0 68.5 L184.5 40.2 L185.0 39.9 L186.7 39.9 L199.0 40.0 L204.0 54.0 L208.6 68.5 L209.2 69.6 L219.7 40.1 L221.5 39.9 L235.1 40.0 L235.6 40.0 L235.7 40.3 L228.2 61.0 L217.5 88.9 L200.4 89.0 L199.9 88.7 L192.1 66.7 L191.6 66.2 L183.6 88.8 L183.2 89.0 L166.5 89.0 L165.9 88.7Z M248.9 64.5 L249.0 66.7 L249.6 68.9 L250.5 70.7 L252.3 73.1 L254.5 74.8 L257.1 76.0 L259.3 76.6 L261.1 76.6 L262.8 76.5 L265.9 75.6 L267.7 74.7 L269.4 73.4 L270.4 72.4 L272.2 69.8 L273.1 67.2 L273.2 64.5 L273.1 62.3 L272.6 60.6 L271.8 58.8 L270.1 56.6 L268.6 55.2 L266.4 53.8 L263.7 52.9 L261.5 52.7 L258.9 52.9 L256.7 53.4 L254.0 54.8 L252.7 55.9 L251.3 57.5 L250.0 59.7 L249.1 62.3Z M438.0 64.5 L438.2 67.2 L438.7 68.9 L440.1 71.6 L441.5 73.2 L442.8 74.3 L445.0 75.6 L446.3 76.1 L449.4 76.6 L451.2 76.5 L454.2 75.6 L456.4 74.4 L457.6 73.3 L459.2 71.6 L460.4 69.3 L461.0 67.6 L461.4 65.0 L461.0 61.9 L460.6 60.6 L459.3 57.9 L458.2 56.7 L456.0 54.8 L454.2 53.8 L452.0 53.0 L449.4 52.8 L445.9 53.3 L443.2 54.7 L441.5 56.2 L440.0 57.9 L438.7 60.6 L438.2 62.3Z";

type LogoImageProps = {
  alt?: string;
  width?: number | `${number}`;
  height?: number | `${number}`;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
};

// Official Modular Wan mark: bright blue (#005efa) on light surfaces, crisp white on dark surfaces.
export function LogoImage(props: LogoImageProps) {
  const w = Number(props.width ?? 32);
  const h = Number(props.height ?? w);
  const alt = props.alt ?? appName;
  const isDecorative = alt === "";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 250 250"
      width={w}
      height={h}
      role={isDecorative ? undefined : "img"}
      aria-label={isDecorative ? undefined : alt}
      aria-hidden={isDecorative || undefined}
      style={{ width: w, height: h, ...props.style }}
      className={cn("shrink-0 fill-[#005efa] dark:fill-white", props.className)}
    >
      <path d="M56.49 36.48 A7.22 7.22 0 0 1 62.92 32.55 L232.23 32.55 A6.02 6.02 0 0 1 237.55 41.39 L224.39 66.19 A7.22 7.22 0 0 1 218.01 70.03 L49.17 70.03 A6.02 6.02 0 0 1 43.82 61.27 Z" />
      <path d="M84.42 84.01 A7.22 7.22 0 0 1 90.63 80.47 L128.65 80.47 A6.02 6.02 0 0 1 133.89 89.46 L65.39 210.24 A7.22 7.22 0 0 1 59.11 213.89 L16.68 213.89 A5.29 5.29 0 0 1 12.12 205.90 Z" />
      <path d="M141.67 105.87 A7.22 7.22 0 0 1 148.06 102.02 L208.25 102.02 A11.55 11.55 0 0 1 219.80 113.57 L219.80 168.14 A49.34 49.34 0 0 1 170.46 217.48 L110.61 217.48 A5.29 5.29 0 0 1 105.88 209.80 L117.14 187.46 A6.74 6.74 0 0 1 123.16 183.75 L163.23 183.75 A15.16 15.16 0 0 0 178.39 168.59 L178.39 141.06 A3.37 3.37 0 0 0 175.02 137.69 L134.06 137.69 A5.54 5.54 0 0 1 129.16 129.58 Z" />
    </svg>
  );
}

export function CompanyName(props: { className?: string }) {
  if (appName.toLowerCase() === "wanmo") {
    return (
      <span
        className={cn(
          "inline-flex items-center text-[#031846] dark:text-white",
          props.className,
        )}
      >
        <span className="sr-only">{appName}</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="148 38.5 328.5 52"
          aria-hidden="true"
          className="h-[0.72em] w-auto fill-current"
        >
          <path fillRule="evenodd" d={WANMO_WORDMARK_PATH} />
        </svg>
      </span>
    );
  }

  const inner = appName.slice(1).search(/[A-Z]/);
  const mid = inner === -1 ? appName.length : inner + 1;
  return (
    <span
      className={cn("font-display font-bold tracking-[0.1em]", props.className)}
    >
      {appName.slice(0, mid).toUpperCase()}
      {mid < appName.length && (
        <span className="matrix-ink">{appName.slice(mid).toUpperCase()}</span>
      )}
    </span>
  );
}
