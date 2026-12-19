
For Wanmo branches, upstream sync, testing or production promotion, read [.agents/skills/wanmo-release/SKILL.md](.agents/skills/wanmo-release/SKILL.md).

## Public Repository OpSec (Mandatory)

This is a **public repository**. Every issue, PR title/body, comment, commit message, tracked file, and screenshot MUST follow strict zero-leak hygiene:

1. **No infrastructure or local host disclosure**: Never write internal build/dev/test machine names, server aliases, IP addresses, SSH ports, container tags, or local absolute filesystem paths (user home directories, workspace directories, or host deployment directories). Use generic wording (`build environment`, `staging environment`, `maintainer review`).
2. **No secrets, key paths, or test accounts**: Never include API keys, private keys, SSH key file paths, secret JSON filenames, non-public env filenames, real staging domains, or test credentials/emails. Use RFC 2606 example domains (`staging.example.com`) and placeholder emails (`user@example.com`) in tests and docs.
3. **Screenshot & media hygiene**: Never commit temporary PR review screenshots into the repository. Any UI screenshot shared publicly must be viewport-only (no browser address bar, tabs, bookmarks, DevTools, or OS bar), logged-out or synthetic-data only, EXIF-stripped, and manually inspected before posting.
4. **Automated CI gate**: `scripts/public-opsec-check.py` enforces OpSec scanning on PR/issue metadata, comments, diffs, and media assets (workflow template at `scripts/public-opsec-gate.workflow.yml` -> `.github/workflows/public-opsec-gate.yml`). Never hardcode private internal identifiers into public workflow or script files.
