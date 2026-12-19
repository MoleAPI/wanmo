import { describe, expect, it } from "bun:test";
import packageJson from "../../../package.json";
import { formatAppVersion, resolveAppVersion, resolveGitSha } from "./version";

describe("appVersion", () => {
  it("adds exactly one leading v", () => {
    expect(formatAppVersion("0.1.0-dev.1")).toBe("v0.1.0-dev.1");
    expect(formatAppVersion("v0.1.0-dev.1")).toBe("v0.1.0-dev.1");
    expect(formatAppVersion("vv0.1.0-dev.1")).toBe("v0.1.0-dev.1");
    expect(formatAppVersion("  V1.2.3 ")).toBe("v1.2.3");
    expect(formatAppVersion("")).toBe("");
    expect(formatAppVersion(undefined)).toBe("");
  });

  it("prefers the override and falls back to package.json", () => {
    expect(packageJson.version).toBe("0.1.0-dev.1");
    expect(resolveAppVersion("v0.2.0-rc.1", packageJson.version)).toBe(
      "v0.2.0-rc.1",
    );
    expect(resolveAppVersion(undefined, packageJson.version)).toBe(
      "v0.1.0-dev.1",
    );
    expect(resolveAppVersion("   ", packageJson.version)).toBe("v0.1.0-dev.1");
  });
});

describe("gitSha", () => {
  it("truncates to 7 characters", () => {
    expect(resolveGitSha("595a2ccca1b2c3d4e5f60718293a4b5c6d7e8f90")).toBe(
      "595a2cc",
    );
    expect(resolveGitSha(" 595a2cc ")).toBe("595a2cc");
  });

  it("is empty when unset", () => {
    expect(resolveGitSha(undefined)).toBe("");
    expect(resolveGitSha("")).toBe("");
    expect(resolveGitSha("   ")).toBe("");
  });
});
