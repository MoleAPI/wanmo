# Browser WebDAV snapshots, version 1

No server route handles WebDAV requests. A connection exists only after the user
enables it. Configuration, Basic authentication credentials, the separate sync
passphrase, and sync baselines stay in page memory. Closing the page requires
unlocking again. Nothing is persisted in cookies, local storage, or snapshots.

The user must create a dedicated directory. All devices use the same directory
and `wanmo-snapshot-v1.bin`. Only HTTPS URLs without embedded credentials, query
strings or fragments are accepted. Fetch omits cookies and referrers and rejects
all redirects. There is no proxy, TLS exception, or fallback host.

Allow this site's exact origin through CORS, with GET, PUT, HEAD and OPTIONS;
allow Authorization, If-Match, If-None-Match and Content-Type; expose ETag.
Strong ETags and reliable conditional writes are required. Before the first
snapshot write, a random 32-byte probe checks creation and stale-write rejection
in a separate `wanmo-check-*.bin` file in the selected dedicated directory.
Probes contain no conversation data and are not deleted automatically, including
when a check fails; users may remove these files themselves.

## Snapshot content

The existing SQLite snapshot exporter makes a consistent copy with VACUUM INTO.
It projects only the tables and columns in `policy.ts` into a fresh temporary
snapshot in the same SQLite pool. That file is vacuumed and exported; the live
database bytes and its deleted/free pages are never uploaded. Media is opt-in
for uploads; downloading imports media present in that snapshot.
Provider configuration, keys, plugins, accounts, logs and local preferences are
excluded. User-written conversation content can still contain personal data.

The binary envelope is:

1. UTF-8 magic `WANMO-DAV-1` followed by a zero byte.
2. A random 16-byte salt.
3. The existing transfer encryption format: 12-byte random IV followed by
   AES-256-GCM ciphertext and authentication tag. PBKDF2-HMAC-SHA-256 uses
   600,000 iterations and the salt string `wanmo-webdav-v1:` plus the salt's hex.

Authenticated plaintext contains the same magic, the SQLite file's lowercase
64-byte SHA-256 hex digest, and the SQLite file. Both file and envelope have a
64 MiB limit; response bodies are bounded while streaming. Decryption and checksum
verification happen before import. Imports validate the exact schema, supported
row shapes, SQLite integrity, and final foreign keys. Changing the projection or
cryptographic format requires a new protocol version.

## Preservation and synchronization

First association requires an explicit upload when empty, or download/merge when
a snapshot already exists. Downloads retain the local database and settings. If
records differ, conflicts and their necessary owned history are preserved as
separate copies with remapped references. Matching history and independent
libraries are reused, including matching versions imported by another device.
Legacy sync IDs retain their identity family. Reimporting the same content adds
no rows. Existing duplicates are not purged. Users review before uploading.
No timestamps choose a winner and deletions are not propagated. Conflicts pause automatic sync.

The existing import recovery point and detached replacement are reused. A failed
swap restores the original database; an interrupted import retains its recovery
point. Non-allowlisted local tables are seeded from the local database only.
Private import workers and errors expose fixed categories rather than database
error details. No WebDAV response body or request credentials are logged.

Writes use If-None-Match for creation or If-Match for updates. A 412 never retries
as an unconditional write. Successful writes are read back and verified. No-change
checks use HEAD plus a stable snapshot hash and skip snapshot transfer. Automatic
sync is off by default, serialized across tabs, and runs at five-minute intervals
only while the page is visible and unlocked. Network failures back off to at most
30 minutes. Closing or freezing a page prevents sync. Cancellation stops network
work; an import already committing finishes its recovery-protected operation.
Disconnecting removes no local or remote data.

## Verification

Run `bun test --env-file=.env.public`. Set `CHROME_BIN` to an installed Chrome
binary to include the two isolated browser-session transport test. It intercepts
virtual HTTPS responses before network access, exercising native fetch and CORS
without changing TLS trust or contacting an external WebDAV server. The SQLite
and controller tests use only synthetic fixtures and an in-process mock server.
