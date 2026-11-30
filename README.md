# GOZIE LIVE

GOZIE LIVE is a multi-camera streaming and broadcast-production application built with React and Cloudflare Workers, D1, Durable Objects, R2 and RealtimeKit.

## Open the application

- **[Open GOZIE LIVE](https://gozie-live.gozielive.workers.dev/gozie-live/)**
- [GitHub Pages entry](https://henry-cee.github.io/gozie-live/) — redirects to the live application
- [Source repository](https://github.com/henry-cee/gozie-live)

The repository home page displays this README and the source files. The website itself is served by the Cloudflare Worker.

## Deployed infrastructure

- Worker: `gozie-live` on `gozielive.workers.dev`
- D1 database: `gozie-live-db`
- R2 bucket: `gozie-live-media`
- Durable Object: `SessionRoom`
- Cloudflare RealtimeKit app: `GOZIE LIVE production broadcast`
- Hourly cleanup trigger: `0 * * * *`

The production Worker is on the RealtimeKit backend. It uses the existing D1 database and account records; the database was not recreated during the backend update.

## Required final configuration

The Worker still needs the secret `REALTIMEKIT_API_TOKEN` before meetings, camera participant tokens, managed livestreaming and recording can be exercised.

Create a Cloudflare API token with **Realtime → Realtime Admin** permission, restricted to the GOZIE LIVE Cloudflare account. Then add it directly in Cloudflare Dashboard:

**Workers & Pages → gozie-live → Settings → Variables and Secrets → Add → Secret**

- Name: `REALTIMEKIT_API_TOKEN`
- Value: the token you created

Do not place this token in GitHub, frontend environment variables, source code, or chat. Cloudflare's RealtimeKit documentation says this token must be used only by the backend. See the [RealtimeKit API-token guidance](https://developers.cloudflare.com/realtime/realtimekit/faq/).

The application will display a setup warning until the secret is available.

## What is implemented

- D1-backed host registration and sign-in
- Session creation and contributor/viewer share links
- RealtimeKit meeting and participant-token integration
- Host and camera React meeting rooms
- RealtimeKit-managed livestream and recording API integration
- HLS audience-player component
- Private R2 media uploads and retrieval
- Durable Object contributor presence/admission
- PBKDF2-HMAC-SHA256 password hashing with compatibility tests
- Responsive mobile studio layout

## Still not complete or not yet verified

The independent custom programme compositor, automatic replacement of selected programme sources with uploaded media, and independent audio mixer are not deployed. RealtimeKit spotlight/pin controls are available in the host meeting UI, but that is not the same as a custom scene compositor.

The configured 200-contributor admission ceiling is not a tested capacity guarantee. Real phone camera publishing, audience playback, recording completion and sustained multi-camera capacity still require end-to-end tests after the RealtimeKit secret is installed.

## Local development

Node.js 22.22+ and npm are required.

```bash
npm install
npm run dev
npm run typecheck
npm run build
```
