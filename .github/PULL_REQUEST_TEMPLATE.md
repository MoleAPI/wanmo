## Summary

<!-- Briefly describe what changed and why. -->

## Verification

<!-- Commands run and observed results. Use generic wording ("CI", "build environment", "staging environment") — never include internal hostnames, IPs, local paths, or test accounts. -->

## Public Repository OpSec Checklist (Required)

- [ ] **No infrastructure or local host leaks**: PR title, body, comments, commits, and diff contain no internal machine/build/staging hostnames, IP addresses, SSH ports, container names, or local filesystem paths (user home dirs, workspace dirs, SSH config paths).
- [ ] **No secrets, key paths, or test accounts**: No API keys, tokens, private key paths, secret JSON filenames, non-public env filenames, real staging domains, or test account credentials/emails.
- [ ] **Screenshots & media sanitized**: No temporary review screenshots committed to the repository; any UI image shown is viewport-only (no address bar/OS chrome), logged-out or synthetic data only, EXIF-stripped, and manually inspected.
