// Verifies Timeline's Standard Webhooks signatures with Web Crypto and routes arrivals by saved place.
// No dependencies: copy this file, set the secret, deploy.

interface Env {
  /** The whsec_ secret from timeline.place › Settings › Webhooks. Set with `npx wrangler secret put`. */
  TIMELINE_WEBHOOK_SECRET: string;
  /** Optional: where to send a notification, such as an ntfy.sh topic URL. */
  NOTIFY_URL?: string;
}

interface StopEvent {
  eventId: string;
  name: "stop.arrived" | "stop.left";
  timestamp: string;
  data: {
    visitId: string;
    place: string;
    placeKind: "saved" | "chosen" | "named" | "guess" | "address";
    savedPlace: { id: string; name: string } | null;
    latitude: number;
    longitude: number;
    timeZone: string;
    arrival: string | null;
    departure: string | null;
    uploadedAt: string;
    summary: string;
    caveat: string;
    test?: boolean;
  };
  cursor: null;
}

const toleranceSeconds = 300;
const encoder = new TextEncoder();

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

function toBase64(bytes: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

/** Compares without stopping at the first difference. */
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}

async function verified(request: Request, rawBody: string, secret: string): Promise<boolean> {
  const id = request.headers.get("webhook-id");
  const timestamp = request.headers.get("webhook-timestamp");
  const signatures = request.headers.get("webhook-signature");
  if (!id || !timestamp || !signatures || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > toleranceSeconds) return false;
  if (!secret.startsWith("whsec_")) return false;

  let raw: Uint8Array<ArrayBuffer>;
  try {
    raw = fromBase64(secret.slice("whsec_".length));
  } catch {
    return false;
  }
  const key = await crypto.subtle.importKey(
    "raw",
    raw,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const expected = toBase64(await crypto.subtle.sign("HMAC", key, encoder.encode(`${id}.${timestamp}.${rawBody}`)));
  // During a secret rotation Timeline sends one signature per secret, separated by spaces.
  return signatures.split(" ").some((part) => part.startsWith("v1,") && sameText(part.slice(3), expected));
}

function messageFor(event: StopEvent): string | null {
  const place = event.data.savedPlace?.name;
  if (event.name !== "stop.arrived") return null;
  if (place === "Office") return "At the office. Today's first meeting is in your calendar.";
  if (place === "Gym") return "At the gym. Check last session's note before you start.";
  if (place === "Home") return "Home. Anything to log from today?";
  return null; // Every other stop stays quiet.
}

export default {
  async fetch(request: Request, env: Env, ctx: { waitUntil(promise: Promise<unknown>): void }): Promise<Response> {
    if (request.method !== "POST") return new Response("Timeline webhook receiver", { status: 200 });

    const rawBody = await request.text();
    if (!(await verified(request, rawBody, env.TIMELINE_WEBHOOK_SECRET))) {
      return new Response("Bad signature", { status: 401 });
    }

    let body: StopEvent | { type: "verification"; challenge: string };
    try {
      body = JSON.parse(rawBody) as StopEvent | { type: "verification"; challenge: string };
    } catch {
      return new Response("Bad JSON", { status: 400 });
    }
    if ("type" in body && body.type === "verification") return Response.json({ challenge: body.challenge });

    const event = body as StopEvent;
    const message = event.data.test ? `Test from Timeline: ${event.data.summary}` : messageFor(event);
    if (message && env.NOTIFY_URL) {
      ctx.waitUntil(fetch(env.NOTIFY_URL, { method: "POST", body: message }));
    }
    console.log(`${event.name} ${event.data.place}: ${message ?? "quiet"}`);
    return new Response(null, { status: 204 });
  },
};
