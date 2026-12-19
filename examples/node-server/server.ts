// A minimal receiver for Timeline's arrival and departure webhooks.
// Run with: TIMELINE_WEBHOOK_SECRET=whsec_... node examples/node-server/server.ts

import { createServer } from "node:http";
import {
  isVerificationRequest,
  parseTimelineWebhook,
  type StopEvent,
  WebhookVerificationError,
} from "../../src/index.ts";

const secret = process.env.TIMELINE_WEBHOOK_SECRET;
if (!secret) throw new Error("Set TIMELINE_WEBHOOK_SECRET to the whsec_ secret from timeline.place › Settings › Webhooks.");
const port = Number(process.env.PORT ?? 8787);

// Retries reuse the event ID, so remember the recent ones and act once.
const seen = new Set<string>();

function route(event: StopEvent): string {
  const { name, data } = event;
  const place = data.savedPlace?.name;
  const arrived = name === "stop.arrived";

  if (place === "Office" && arrived) return "Morning brief: pull today's calendar and unread mail.";
  if (place === "Office" && !arrived) return "Left the office: draft the end-of-day summary.";
  if (place === "Gym" && arrived) return "At the gym: show the last session's note.";
  if (place === "Gym" && !arrived) return "Workout done: ask how it went and log it.";
  if (place === "Home" && arrived) return "Home: dim the hallway light.";
  if (place === "Home" && !arrived) return "Left home: check the windows are shut.";
  return "Quiet: no rule for this place.";
}

const server = createServer((request, response) => {
  if (request.method !== "POST") {
    response.writeHead(405).end();
    return;
  }

  const maxBytes = 1024 * 1024;
  let size = 0;
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => {
    size += chunk.length;
    if (size > maxBytes) {
      response.writeHead(413).end();
      request.destroy();
      return;
    }
    chunks.push(chunk);
  });
  request.on("end", () => {
    // Verify the raw bytes, before any JSON parsing.
    const rawBody = Buffer.concat(chunks);
    let webhook;
    try {
      webhook = parseTimelineWebhook(rawBody, request.headers, secret);
    } catch (error) {
      if (!(error instanceof WebhookVerificationError)) throw error;
      console.warn(`Refused a delivery: ${error.code}`);
      response.writeHead(401).end();
      return;
    }

    // Only an MCP Events subscription gets this, once; webhooks added on timeline.place never do.
    if (isVerificationRequest(webhook)) {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ challenge: webhook.challenge }));
      return;
    }

    // Answer quickly; do slow work after responding.
    response.writeHead(204).end();
    if (seen.has(webhook.eventId)) return;
    seen.add(webhook.eventId);
    if (seen.size > 1000) seen.delete(seen.values().next().value as string);

    if (webhook.data.test) {
      console.log(`Test from Timeline's settings: ${webhook.data.summary}`);
      return;
    }
    console.log(`${webhook.data.summary} → ${route(webhook)}`);
  });
});

server.listen(port, () => console.log(`Listening for Timeline webhooks on http://localhost:${port}`));
