import { SKILLS } from "./skills-registry";

/**
 * The Skill Hub as /llms.txt and /llms-full.txt list it: the directory
 * itself, with the entry count read from the registry. No per-skill
 * popularity, and no claim that a client install was tested.
 */
export function skillsDiscoveryLines(
  page: (href: "/skills") => string,
): string[] {
  return [
    `- [Agent Skills Hub](${page("/skills")}): ${SKILLS.length} open-source Agent Skills with source repository, pinned ref, SPDX license, declared permissions and a copyable install prompt for Claude Code, Codex, Cursor, DSH and WorkBuddy.`,
  ];
}
