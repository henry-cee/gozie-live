# GOZIE LIVE — Cloudflare deployment status

## Production URLs

- **Application:** https://gozie-live.gozielive.workers.dev/gozie-live/
- **GitHub Pages entry:** https://henry-cee.github.io/gozie-live/ (redirects to the application)
- **Source repository:** https://github.com/henry-cee/gozie-live

## Production Cloudflare resources

- Account: dedicated **Live Stream** Cloudflare account.
- Account ID: `d210fdaad025b0bddf6276048c4e1957`.
- Worker: `gozie-live`.
- Latest verified Worker deployment: `fde6db6d-8891-40d0-ab59-2849692aeee1`.
- Latest Worker version: `aa9fcfdb-aae9-4c71-b857-9c77e45d7675`, currently receiving 100% of traffic.
- D1 database: `gozie-live-db`, ID `67f8680e-5c19-4cc6-b082-65d12dc7846a`.
- R2 bucket: `gozie-live-media`.
- Durable Object: `SessionRoom`, SQLite-backed.
- RealtimeKit app: `GOZIE LIVE production broadcast`, ID `40b677dd-61ec-4310-b75c-f2b66610ee7b`.
- Existing RealtimeKit presets: `gozie_host` and `gozie_camera`.
- Hourly cleanup trigger: `0 * * * *`.

## Cloudflare architecture

- **Workers:** serves the React website and same-origin API.
- **D1:** host accounts, sessions, contributors, assets and recording metadata.
- **Durable Objects:** per-session participant admission and presence.
- **RealtimeKit:** host/camera meetings, participant credentials, managed livestream and recording API integration.
- **R2:** private media uploads and file retrieval.
- **Cron:** removes expired recording objects and expired login/viewer presence.

No Supabase or LiveKit integration is used.

## Verified deployment work

- GitHub Pages root entry is an `index.html` redirect to the Cloudflare application; `.nojekyll` is present.
- The new GitHub repository contains the complete source project and compiled `cloudflare-build` artifact.
- GitHub Actions typecheck, PBKDF2 compatibility test, frontend build, Worker compilation and configuration dry-run succeeded for the deployed source revision.
- The live Worker was updated to the RealtimeKit backend from the new repository. The previous Realtime SFU-only API implementation was replaced.
- Worker bindings were retained, and RealtimeKit account/app identifiers were added.
- Existing D1 data was preserved. At the time of verification it contained one host account and one login session; no broadcast sessions had yet been created.
- The deployed `SessionRoom` Durable Object uses the same participant table schema/protocol as the new source implementation.

## Required secret before live media tests

The Worker currently has no `REALTIMEKIT_API_TOKEN` secret. Without it, the backend intentionally refuses to create RealtimeKit meetings or participant tokens. Host registration and sign-in remain D1-backed, but broadcast start, camera joining, managed livestream and recording cannot be completed until this is configured.

Create a Cloudflare API token with **Realtime → Realtime Admin** permission and restrict it to this account. Then add it as a Worker secret:

**Cloudflare Dashboard → Workers & Pages → gozie-live → Settings → Variables and Secrets → Add → Secret**

- Secret name: `REALTIMEKIT_API_TOKEN`
- Secret value: the newly created token

Keep it server-side. Do not store it in GitHub, the frontend, source files, or chat. The current Cloudflare connection does not have the API Tokens Read/Write permission, so this token must be created in the Cloudflare dashboard by the account owner.

After saving the secret, recheck `GET /health`; its `realtimeKit` field should report `configured`. Then test account sign-in, create a session, start a broadcast, join with a camera phone, check viewer playback, and test a recording.

## Programme-production limitations

The application integrates RealtimeKit's managed meeting/livestream and recording APIs, but the independent custom programme compositor is not deployed. Automatic source replacement using uploaded media and an independent audio mixer are also not connected. RealtimeKit host spotlight/pin controls do not constitute a custom scene compositor.

The configured 200-contributor admission ceiling is not a performance guarantee. Multi-camera, viewer and recording capacity still needs staged real-device/load testing.

## Cost and operations

Cloudflare-only does not mean free or unlimited. Realtime egress, RealtimeKit recording/livestream usage, Workers, D1, R2 operations and storage may incur usage charges. Confirm account pricing and limits before a high-volume public event.
