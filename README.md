<p align="center">
  <img src="assets/hero-banner.svg" alt="Timeline MCP: iPhone location history and arrival webhooks for Claude, ChatGPT, Meta Muse, Grok Bot and MCP clients" width="100%">
</p>

<p align="center">
  <a href="https://registry.modelcontextprotocol.io/v0/servers?search=place.timeline/timeline"><img alt="MCP Registry: place.timeline/timeline" src="https://img.shields.io/badge/MCP_Registry-place.timeline%2Ftimeline-ff6b1a"></a>
  <a href="https://timeline.place/mcp"><img alt="Endpoint: timeline.place/mcp" src="https://img.shields.io/badge/endpoint-timeline.place%2Fmcp-1c1c1e"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-333333"></a>
</p>

**[Timeline](https://timeline.place)** is an iPhone app that records the places you visit and how you travel between them, and exposes that history to AI agents over MCP (`https://timeline.place/mcp`) and arrival/departure webhooks.

This repo contains client configs, a zero-dependency Standard Webhooks verifier (`src/verify.ts`), starter webhook receivers, and prompt rules.

## Connect

| Client | How |
| --- | --- |
| **Claude** | Install from the [connector directory](https://claude.ai/directory/timeline), or **Customize › Connectors › Add custom connector** with `https://timeline.place/mcp` |
| **ChatGPT** | Install **Timeline: Trips & Places** from the [plugin directory](https://chatgpt.com/plugins/plugin_asdk_app_6af0a196aedc81918fb91a1204d1bd53) |
| **Claude Code** | `claude mcp add --transport http --scope user timeline https://timeline.place/mcp` ([script](clients/claude-code.sh)) |
| **Cursor** | Add [`clients/cursor.json`](clients/cursor.json) to `~/.cursor/mcp.json` |
| **Meta Muse** | Add Timeline from Muse's connector catalog |
| **Grok Bot & other MCP clients** | Add the remote server `https://timeline.place/mcp` ([generic config](clients/generic-mcp.json)) |

To connect an agent, enable sharing under **Settings › Agents** in the [Timeline iPhone app](https://apps.apple.com/app/timeline-location-history/id6821672830) (requires Timeline Pro), then add the server in your client and sign in over OAuth 2.1 with the same Apple or Google account.

## How agents use it

<p align="center">
  <img src="assets/day-in-the-life.svg" alt="A Tuesday with a place-aware agent: acts at Work, the grocery store and Home, stays quiet at a coffee stop" width="100%">
</p>

Agents can react when you arrive or leave (`stop.arrived`, `stop.left`) and query your past days on demand. Read tools return plain text so models can quote stops directly. Sample `get_day`:

```text
Tuesday, 1 December 2026. Times are in America/New_York. The phone last synced 21:20 today (4 min ago).
Mon 30 Nov, 22:47–08:14  Home (saved place) · 9 h 27 min
08:14–08:58  travelling · 44 min: on foot 4 min, then by train 36 min, then on foot 4 min
08:58–12:33  Work (saved place) · 3 h 35 min
12:33–12:40  travelling · 7 min: on foot 7 min
12:40–12:54  probably Blue Bottle Coffee · coffee shop · 14 min
12:54–13:01  travelling · 7 min: on foot 7 min
13:01–17:22  Work (saved place) · 4 h 21 min
17:22–17:45  travelling · 23 min: cycling 23 min
17:45–18:03  Trader Joe's · grocery store · 18 min
18:03–18:16  travelling · 13 min: cycling 13 min
18:16–20:49  Gym (saved place) · 2 h 33 min
  note (Claude): Squat 5x5 185 lb, bench 5x5 135 lb, row 3x8 115 lb.
20:49–21:08  travelling · 19 min: cycling 19 min
since 21:08  Home (saved place) · still there when last seen 21:20 today (12 min so far)
Time at saved places this day: Home 8 h 26 min, Work 7 h 56 min, Gym 2 h 33 min.
```

## Tools and events

| Name | Scope | Description |
| --- | --- | --- |
| `get_current_location` | `timeline:read` | Last uploaded position, how long ago, and the stop you are at or last left |
| `get_day` | `timeline:read` | One local day: stops, durations, travel legs, gaps and time at saved places |
| `get_visits` | `timeline:read` | Multi-day range (up to 31 days), formatted like `get_day` |
| `search_visits` | `timeline:read` | Typo-tolerant search by place name, street or category (`query`, optional `from`, `to`, `limit`) |
| `list_saved_places` | `timeline:read` | Saved places (Home, Work, etc.) with addresses |
| `list_place_choices` | `timeline:read` | Nearby candidate places Timeline considers for one stop, numbered |
| `add_note` | `timeline:write` | Writes this agent's note on a stop without touching your own notes |
| `choose_place` | `timeline:write` | Picks a place from `list_place_choices`; **Still on the way** turns a traffic stop back into travel |
| `choose_travel` | `timeline:write` | Sets travel mode: `foot`, `cycle`, `car`, `bus`, `tram`, `underground`, `train`, `flight` or `boat` |
| `stop.arrived` | event | Fired when the iPhone reports you settled at a stop |
| `stop.left` | event | Fired when the iPhone reports you left a stop |

Write tools cannot add, move, or delete stops, or change stop times.

Events can be filtered to one saved place (`savedPlace: "Home"`) or saved places only (`savedPlacesOnly: true`), delivered over [MCP Events](https://timeline.place/guides/mcp-events) or configured under **Settings › Webhooks** on [timeline.place](https://timeline.place/settings) (up to 10 endpoints).

## Webhooks

<p align="center">
  <img src="assets/architecture.svg" alt="iPhone visit detection to timeline.place/mcp to agents and webhooks" width="100%">
</p>

Each delivery is a signed [Standard Webhooks](https://www.standardwebhooks.com/) `POST`:

```http
POST /your/endpoint
content-type: application/json
user-agent: Timeline-Events/1.0 (+https://timeline.place/)
webhook-id: 7f0c6a1e-…
webhook-timestamp: 1796165172
webhook-signature: v1,<base64 HMAC-SHA256>
```

```json
{
  "eventId": "7f0c6a1e-…",
  "name": "stop.arrived",
  "timestamp": "2026-12-01T22:45:00.000Z",
  "data": {
    "visitId": "5b3f8a2c-…",
    "place": "Gym (saved place)",
    "placeKind": "saved",
    "savedPlace": { "id": "8f1e2d3c-…", "name": "Gym" },
    "latitude": 40.7181,
    "longitude": -73.9571,
    "timeZone": "America/New_York",
    "arrival": "2026-12-01T22:45:00.000Z",
    "departure": null,
    "uploadedAt": "2026-12-01T22:46:12.000Z",
    "summary": "Arrived at Gym (saved place) at 17:45.",
    "caveat": "Times are what the person's iPhone recorded and uploaded. …"
  },
  "cursor": null
}
```

`placeKind` is `saved`, `chosen`, `named`, `guess`, or `address`. Test deliveries from Settings set `"test": true`. If a bearer token is configured on the webhook, it is sent as `authorization: Bearer <token>`.

Verify deliveries with [`src/verify.ts`](src/verify.ts) (uses only `node:crypto`):

```ts
import { isVerificationRequest, parseTimelineWebhook, WebhookVerificationError } from "./src/index.ts";

// Pass rawBody as received, before JSON.parse.
try {
  const webhook = parseTimelineWebhook(rawBody, request.headers, process.env.TIMELINE_WEBHOOK_SECRET!);
  if (isVerificationRequest(webhook)) return { challenge: webhook.challenge };
  if (webhook.data.test) return;
  if (webhook.name === "stop.arrived" && webhook.data.savedPlace?.name === "Gym") {
    // ...
  }
} catch (error) {
  if (error instanceof WebhookVerificationError) return reply(401, error.code);
  throw error;
}
```

Supports single or rotated `whsec_` secrets, multi-signature headers, and configurable replay tolerance (default 300 s).

### Starters & prompts

- [**`examples/node-server`**](examples/node-server) — Node receiver with verification, deduplication, and saved-place routing
- [**`examples/cloudflare-worker`**](examples/cloudflare-worker) — single-file Web Crypto verifier ready for `npx wrangler deploy`
- [**`examples/home-assistant`**](examples/home-assistant) — Home Assistant blueprint for arriving at or leaving a saved place, plus the plain YAML
- [**`examples/n8n`**](examples/n8n) — importable n8n workflow branching by place
- [**`prompts/proactive-rules.md`**](prompts/proactive-rules.md) — prompt rules (silence-by-default, grocery list, office brief, gym log, state tax residency days, client-site recap)

### Delivery behavior

- Any `2xx` succeeds. `408`, `425`, `429`, `5xx`, and network errors retry with exponential backoff (5 s up to 5 min, 12 attempts over ~30 min) reusing the same `webhook-id`.
- `410 Gone` removes the webhook; other `4xx` responses are not retried.
- Three failed events trigger an alert email; a webhook still failing after 7 days is disabled.

## Development

```sh
npm install
npm run check   # typecheck (tsc --noEmit) and tests (vitest)
```

## License

[MIT](LICENSE)
