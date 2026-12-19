# Node server

A small HTTP server that checks each delivery's signature, answers fast, ignores retries it has already handled, and routes arrivals and departures by saved place (Office, Gym, Home). Every other stop stays quiet.

Needs Node 22.18 or later, which runs TypeScript directly.

```sh
TIMELINE_WEBHOOK_SECRET=whsec_... node examples/node-server/server.ts
```

To try it from the internet, put it behind a tunnel (`cloudflared tunnel --url http://localhost:8787` or `ngrok http 8787`), then on [timeline.place](https://timeline.place/settings) open **Settings › Webhooks**, add the tunnel's URL and choose **Send test**. The test arrives with `"test": true`, so the server logs it and does nothing else.

Change `route()` to do real work. Respond first and do slow work after: Timeline retries anything that isn't a 2xx.

The server imports the verifier from `src/`. In your own project, copy `src/verify.ts` and `src/types.ts`; they have no dependencies.
