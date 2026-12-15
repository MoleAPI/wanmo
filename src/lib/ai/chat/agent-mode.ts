// Agent Mode Phase 1 is a preset over the existing tool loop: web search plus
// the built-in tools. Turning it off restores exactly what was on before.

export type AgentModeState = {
  on: boolean;
  prev?: { webSearch: boolean; tools: string[] };
};

type ToolState = {
  webSearch: boolean;
  tools: string[];
  agentMode: AgentModeState;
};

export function applyAgentMode(
  state: ToolState,
  on: boolean,
  agentTools: readonly string[],
): ToolState {
  if (on) {
    // Already on: keep the original snapshot, never snapshot Agent's own state.
    if (state.agentMode.on) return state;
    return {
      webSearch: true,
      tools: [...agentTools],
      agentMode: {
        on: true,
        prev: { webSearch: state.webSearch, tools: [...state.tools] },
      },
    };
  }
  const prev = state.agentMode.prev;
  return {
    webSearch: prev ? prev.webSearch : state.webSearch,
    tools: prev ? [...prev.tools] : state.tools,
    agentMode: { on: false },
  };
}
