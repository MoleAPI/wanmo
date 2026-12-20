---
name: wanmo-docs-audit
description: Apply the Wanmo documentation writing and audit standard to the application directory, shared setup guides, screenshots and machine-readable setup instructions. Use when reviewing or changing Wanmo docs.
---

# Wanmo documentation checks

Use the global $docs-audit skill when available. This project profile also works on its own. For deployments follow the project release skill. Keep review reports and temporary screenshots outside the repository.

## Write

Start in English. Lead with the supported client version, task, address rule and first safe action. Keep optional versions and troubleshooting separate. Keep the guide registry, translated strings, setup prompt, HowTo steps, and discovery instructions consistent. Maintain the locale key and interpolation contract. Prefer copyable, secret-free examples. Use synthetic, inspected, metadata-free viewport captures. Distinguish a paid example from an automatically selected model.

## Reproduce and verify

- On the English integrations directory, try OpenCode before scripts finish, then open code, open-code, web ui, a missing name and Clear. Verify category counts, reload, Back, keyboard focus, and status announcements.
- On OpenCode, check prerequisites, login and cost guidance, API base suffix, protocol and model selection, copied JSON, Windows and Unix commands, thumbnails, zoom, test and rollback. Check both 2.x packages and the 1.x alternative against current official docs. Keep existing provider settings intact. Test loading failure, no compatible models, one protocol and both protocols. Never silently insert a paid model.
- A placeholder or invented model may appear in local discovery. Test that counterexample. Confirm the actual path and selected ID against a local stub. A real reply with a matching usage record is required to claim live success.
- Exercise a chat client, a CLI, and both custom pages. Fetch HTML with scripting off. Compare the main article with HowTo and llms.txt. Verify steps, version, API, credential handling, verification, evidence and recovery can be extracted without relying on a screenshot or client-side toggle. Test account data must never enter public output.
- Check 320 and 390 px, desktop, contrast in both themes and keyboard navigation. Review Pixelwise, axe and English lint findings by cause. Exclude intentional test-site indexing restrictions. Record first action position, copy result and remaining limits.
- Run the relevant docs, layout, discovery and translation checks. For a release record the verified revision privately and repeat the browser tasks on the deployed frontend.
