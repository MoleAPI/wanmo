import { describe, expect, it } from "bun:test";
import { readStatusVersionFields } from "./status-version";

describe("readStatusVersionFields", () => {
  it("reads the three optional version fields", () => {
    expect(
      readStatusVersionFields({
        version: "v0.1.0-dev.1",
        project_version: "v0.1.0-dev.1",
        upstream_version: " v1.0.0-rc ",
        upstream_repo: "QuantumNous/new-api",
      }),
    ).toEqual({
      project_version: "v0.1.0-dev.1",
      upstream_version: "v1.0.0-rc",
      upstream_repo: "QuantumNous/new-api",
    });
  });

  it("returns nothing for a gateway that does not serve them yet", () => {
    expect(readStatusVersionFields({ version: "v1.0.0" })).toEqual({});
    expect(readStatusVersionFields(undefined)).toEqual({});
    expect(readStatusVersionFields(null)).toEqual({});
    expect(readStatusVersionFields("v1.0.0")).toEqual({});
  });

  it("drops empty and non-string values", () => {
    expect(
      readStatusVersionFields({
        project_version: "",
        upstream_version: 1,
        upstream_repo: "   ",
      }),
    ).toEqual({});
  });
});
