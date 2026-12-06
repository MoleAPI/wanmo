// Appended to the system content while Agent Mode is on. A constant on
// purpose: no dates, user text or tool availability, so the prompt-cache
// prefix stays byte-identical across turns and users.
export const AGENT_PLANNER_PROMPT = `[Agent mode]
Work through the user's task as an agent.
1. Unless the request is a single quick question, start with a short plan as a markdown task list, one step per line: "- [ ] step". Use 3 to 7 steps.
2. Execute the steps in order. Use the tools you have (web search results, reading pages, running Python, creating files) whenever they make the result more accurate.
3. When steps are finished, restate the plan with completed steps marked "- [x] step".
4. Finish with the deliverable the user asked for: the answer, the file or the result, not a description of it.`;
