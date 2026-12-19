import { describe, expect, it } from "bun:test";
import { applyAgentMode } from "./agent-mode";

const AGENT_TOOLS = ["create_document", "fetch_page", "run_python"];

describe("applyAgentMode", () => {
  it("turns on web search and every agent tool, snapshotting the previous state", () => {
    const next = applyAgentMode(
      { webSearch: false, tools: ["fetch_page"], agentMode: { on: false } },
      true,
      AGENT_TOOLS,
    );
    expect(next).toEqual({
      webSearch: true,
      tools: AGENT_TOOLS,
      agentMode: {
        on: true,
        prev: { webSearch: false, tools: ["fetch_page"] },
      },
    });
  });

  it("restores the exact previous web search and tools when turned off", () => {
    const before = {
      webSearch: true,
      tools: ["run_python"],
      agentMode: { on: false },
    };
    const on = applyAgentMode(before, true, AGENT_TOOLS);
    const off = applyAgentMode(on, false, AGENT_TOOLS);
    expect(off).toEqual(before);
  });

  it("keeps the first snapshot when turned on twice", () => {
    const on = applyAgentMode(
      { webSearch: false, tools: [], agentMode: { on: false } },
      true,
      AGENT_TOOLS,
    );
    expect(applyAgentMode(on, true, AGENT_TOOLS)).toBe(on);
    expect(applyAgentMode(on, false, AGENT_TOOLS)).toEqual({
      webSearch: false,
      tools: [],
      agentMode: { on: false },
    });
  });

  it("turning off with no snapshot leaves tools alone", () => {
    const state = {
      webSearch: true,
      tools: ["fetch_page"],
      agentMode: { on: false },
    };
    expect(applyAgentMode(state, false, AGENT_TOOLS)).toEqual(state);
  });

  it("does not alias the caller's arrays", () => {
    const tools = ["fetch_page"];
    const on = applyAgentMode(
      { webSearch: false, tools, agentMode: { on: false } },
      true,
      AGENT_TOOLS,
    );
    tools.push("mutated");
    expect(on.agentMode.prev?.tools).toEqual(["fetch_page"]);
    expect(on.tools).not.toBe(AGENT_TOOLS);
  });
});
