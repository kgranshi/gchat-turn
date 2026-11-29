# G Chat TURN Worker

Cloudflare Worker that returns short-lived Cloudflare Realtime TURN ICE credentials for G Chat.

## Required Cloudflare Worker secrets

Add these under Worker Settings → Variables and Secrets as encrypted **Secrets**:

- `TURN_KEY_ID`: TURN key ID/UID.
- `TURN_API_TOKEN`: TURN key secret/token.

Never commit either value to GitHub or paste it into chat.

## Endpoint

After deploying the Worker, use:

`https://<worker-name>.<workers-subdomain>.workers.dev/turn-credentials`

The response is Cloudflare's `{ "iceServers": [...] }` JSON with temporary credentials (TTL: 86400 seconds).

## Important security note

The starter Worker includes a basic per-IP throttle and optional web-origin allowlist, but it does not yet verify Firebase Authentication. Treat it as a development scaffold, not production-hardened. Before public launch, add Firebase ID-token verification for both Web and Android requests. Do not share the endpoint publicly.

## Deploy

Create a Cloudflare Worker named `gchat-turn` using `src/worker.js`. Add the two encrypted secrets above. Set `ALLOWED_ORIGINS` to the exact G Chat web origin(s), comma-separated. Do not deploy for public use until Firebase authentication verification is added.
