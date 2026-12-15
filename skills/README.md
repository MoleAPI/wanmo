# Wanmo Agent Skills

Agent Skills written and maintained in this repository. Each directory holds
one `SKILL.md` in the [Agent Skills format](https://agentskills.io/specification).
They are listed on the site at `/skills`, from
`src/lib/ecosystem/skills-registry.ts`.

| Skill                             | What it does                                                                              |
| --------------------------------- | ----------------------------------------------------------------------------------------- |
| `wanmo-product-photo-workflow`    | Plans and runs product photo jobs on the Wanmo image endpoint, one priced step at a time. |
| `wanmo-short-video-storyboard`    | Turns a brief into a shot list and submits each shot as an async video task.              |
| `wanmo-multi-model-pricing-audit` | Compares the public prices of candidate models for a stated workload. Read-only.          |

Licence: AGPL-3.0, version 3 only, the same as the rest of this repository
(`LICENSE` at the root). No client has been tested against these skills yet;
the site marks all five clients as unverified.

None of these skills ships a script. They are instructions only. The two
generation skills spend account balance when the agent follows them, and say
so before every paid call.
