import { createHmac, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  isStopEvent,
  isVerificationRequest,
  parseTimelineWebhook,
  type StopEvent,
  signWebhook,
  type WebhookErrorCode,
  WebhookVerificationError,
  verifyWebhookSignature,
} from "../src/index.ts";

const secret = `whsec_${randomBytes(32).toString("base64")}`;
const nextSecret = `whsec_${randomBytes(32).toString("base64")}`;
const now = new Date("2026-12-01T22:45:30Z");
const seconds = Math.floor(now.getTime() / 1000);

const arrived: StopEvent = {
  eventId: "7d1c9e1e-4b5f-4a8e-9d55-0f0c4e0b9a11",
  name: "stop.arrived",
  timestamp: "2026-12-01T22:44:10.000Z",
  data: {
    visitId: "5b3f8a2c-1d9e-4c7b-a6f0-2e8d4c1b7a90",
    place: "Trader Joe's (saved place)",
    placeKind: "saved",
    savedPlace: { id: "8f1e2d3c-4b5a-4968-8776-655443322110", name: "Trader Joe's" },
    latitude: 40.7181,
    longitude: -73.9571,
    timeZone: "America/New_York",
    arrival: "2026-12-01T22:44:10.000Z",
    departure: null,
    uploadedAt: "2026-12-01T22:45:02.000Z",
    summary: "Arrived at Trader Joe's (saved place) at 5:44 PM.",
    caveat:
      "Times are what the person's iPhone recorded and uploaded. Short stops can be missed, events can arrive late " +
      "when the phone was offline, and a stop can later be corrected; check get_day for the current record.",
  },
  cursor: null,
};

const left: StopEvent = {
  eventId: "0e4a2b61-7c3d-4f19-8a2e-5d6c7b8a9f01",
  name: "stop.left",
  timestamp: "2026-12-01T13:12:00.000Z",
  data: {
    visitId: "c2a7e9d1-3f4b-4e6a-9c8d-7b6a5f4e3d21",
    place: "probably Blue Bottle Coffee",
    placeKind: "guess",
    savedPlace: null,
    latitude: 40.742,
    longitude: -74.0048,
    timeZone: "America/New_York",
    arrival: null,
    departure: "2026-12-01T13:12:00.000Z",
    uploadedAt: "2026-12-01T13:20:41.000Z",
    summary: "Left probably Blue Bottle Coffee at 8:12 AM; the arrival wasn't seen.",
    caveat: arrived.data.caveat,
  },
  cursor: null,
};

const test: StopEvent = {
  eventId: `test_${now.getTime()}`,
  name: "stop.arrived",
  timestamp: now.toISOString(),
  data: {
    visitId: "00000000-0000-4000-8000-000000000000",
    place: "Home (saved place)",
    placeKind: "saved",
    savedPlace: { id: "00000000-0000-4000-8000-000000000001", name: "Home" },
    latitude: 40.7128,
    longitude: -74.006,
    timeZone: "America/New_York",
    arrival: now.toISOString(),
    departure: null,
    uploadedAt: now.toISOString(),
    summary: "A test from Timeline's settings: nobody arrived anywhere.",
    caveat: "This is a test event. Nothing happened.",
    test: true,
  },
  cursor: null,
};

/** Signs as Timeline does, independently of the library under test. */
function sign(id: string, timestamp: number, body: string, key = secret): string {
  const raw = Buffer.from(key.slice("whsec_".length), "base64");
  return `v1,${createHmac("sha256", raw).update(`${id}.${timestamp}.${body}`).digest("base64")}`;
}

function delivery(event: StopEvent | object, { timestamp = seconds, signature }: { timestamp?: number; signature?: string } = {}) {
  const body = JSON.stringify(event);
  const id = "eventId" in event ? String(event.eventId) : "msg_verification_1";
  return {
    body,
    headers: {
      "content-type": "application/json",
      "user-agent": "Timeline-Events/1.0 (+https://timeline.place/)",
      "webhook-id": id,
      "webhook-timestamp": String(timestamp),
      "webhook-signature": signature ?? sign(id, timestamp, body),
    } as Record<string, string>,
  };
}

function failure(run: () => unknown): WebhookErrorCode {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(WebhookVerificationError);
    return (error as WebhookVerificationError).code;
  }
  throw new Error("Expected the delivery to be refused");
}

describe("verifyWebhookSignature", () => {
  it("accepts a delivery Timeline signed", () => {
    const { body, headers } = delivery(arrived);
    expect(() => verifyWebhookSignature(body, headers, secret, { now })).not.toThrow();
  });

  it("matches the Standard Webhooks reference vector", () => {
    const headers = {
      "webhook-id": "msg_p5jXN8AQM9LWM0D4loKWxJek",
      "webhook-timestamp": "1614265330",
      "webhook-signature": "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=",
    };
    expect(() =>
      verifyWebhookSignature('{"test": 2432232314}', headers, "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw", {
        now: new Date(1614265330 * 1000),
      }),
    ).not.toThrow();
  });

  it("accepts a Buffer body and a Fetch Headers object", () => {
    const { body, headers } = delivery(arrived);
    expect(() => verifyWebhookSignature(Buffer.from(body), new Headers(headers), secret, { now })).not.toThrow();
  });

  it("finds headers whatever their case", () => {
    const { body, headers } = delivery(arrived);
    const shouted = Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toUpperCase(), value]));
    expect(() => verifyWebhookSignature(body, shouted, secret, { now })).not.toThrow();
  });

  it("accepts either signature while a secret is rotated", () => {
    const { body, headers } = delivery(arrived);
    const both = `${sign(arrived.eventId, seconds, body, secret)} ${sign(arrived.eventId, seconds, body, nextSecret)}`;
    const rotating = { ...headers, "webhook-signature": both };
    expect(() => verifyWebhookSignature(body, rotating, secret, { now })).not.toThrow();
    expect(() => verifyWebhookSignature(body, rotating, nextSecret, { now })).not.toThrow();
  });

  it("accepts any of several secrets the receiver holds", () => {
    const { body, headers } = delivery(arrived, {
      signature: sign(arrived.eventId, seconds, JSON.stringify(arrived), nextSecret),
    });
    expect(() => verifyWebhookSignature(body, headers, [secret, nextSecret], { now })).not.toThrow();
  });

  it("refuses a signature made with another secret", () => {
    const { body, headers } = delivery(arrived);
    expect(failure(() => verifyWebhookSignature(body, headers, nextSecret, { now }))).toBe("no_matching_signature");
  });

  it("refuses a garbled signature and unknown versions", () => {
    const { body, headers } = delivery(arrived);
    for (const signature of ["v1,bm90IGEgc2lnbmF0dXJl", "v2,abc", "nonsense", "v1,"]) {
      const bad = { ...headers, "webhook-signature": signature };
      expect(failure(() => verifyWebhookSignature(body, bad, secret, { now }))).toBe("no_matching_signature");
    }
  });

  it("refuses a body changed after signing", () => {
    const { body, headers } = delivery(arrived);
    const tampered = body.replace("Trader Joe's", "Whole Foods");
    expect(failure(() => verifyWebhookSignature(tampered, headers, secret, { now }))).toBe("no_matching_signature");
  });

  it("refuses a body that was parsed and re-serialised", () => {
    const { body, headers } = delivery(arrived);
    const pretty = JSON.stringify(JSON.parse(body), null, 2);
    expect(failure(() => verifyWebhookSignature(pretty, headers, secret, { now }))).toBe("no_matching_signature");
  });

  it("refuses a webhook-id swapped onto another signature", () => {
    const { body, headers } = delivery(arrived);
    const swapped = { ...headers, "webhook-id": "0e4a2b61-7c3d-4f19-8a2e-5d6c7b8a9f01" };
    expect(failure(() => verifyWebhookSignature(body, swapped, secret, { now }))).toBe("no_matching_signature");
  });

  it("refuses a delivery signed too long ago, or in the future", () => {
    const old = delivery(arrived, { timestamp: seconds - 301 });
    expect(failure(() => verifyWebhookSignature(old.body, old.headers, secret, { now }))).toBe("timestamp_too_old");
    const future = delivery(arrived, { timestamp: seconds + 301 });
    expect(failure(() => verifyWebhookSignature(future.body, future.headers, secret, { now }))).toBe(
      "timestamp_too_new",
    );
  });

  it("allows the tolerance to be changed", () => {
    const old = delivery(arrived, { timestamp: seconds - 600 });
    expect(() => verifyWebhookSignature(old.body, old.headers, secret, { now, toleranceSeconds: 900 })).not.toThrow();
    const edge = delivery(arrived, { timestamp: seconds - 300 });
    expect(() => verifyWebhookSignature(edge.body, edge.headers, secret, { now })).not.toThrow();
  });

  it("refuses a timestamp that isn't unix seconds", () => {
    const { body, headers } = delivery(arrived);
    for (const timestamp of ["2026-12-01T17:45:30Z", "-5", "1.5", "abc"]) {
      const bad = { ...headers, "webhook-timestamp": timestamp };
      expect(failure(() => verifyWebhookSignature(body, bad, secret, { now }))).toBe("invalid_timestamp");
    }
  });

  it("refuses a malformed secret", () => {
    const { body, headers } = delivery(arrived);
    for (const bad of ["", "whsec_", "whsec_not base64!", secret.slice("whsec_".length), "sk_live_abc"]) {
      expect(failure(() => verifyWebhookSignature(body, headers, bad, { now }))).toBe("invalid_secret");
    }
    expect(failure(() => verifyWebhookSignature(body, headers, [], { now }))).toBe("invalid_secret");
  });

  it("refuses a delivery missing any of the three headers", () => {
    const { body, headers } = delivery(arrived);
    for (const name of ["webhook-id", "webhook-timestamp", "webhook-signature"]) {
      const { [name]: _missing, ...rest } = headers;
      expect(failure(() => verifyWebhookSignature(body, rest, secret, { now }))).toBe("missing_header");
    }
    expect(failure(() => verifyWebhookSignature(body, { ...headers, "webhook-id": "  " }, secret, { now }))).toBe(
      "missing_header",
    );
  });
});

describe("signWebhook", () => {
  it("signs as Timeline does, once per secret", () => {
    const body = JSON.stringify(arrived);
    expect(signWebhook("msg_1", seconds, body, secret)).toBe(sign("msg_1", seconds, body));
    expect(signWebhook("msg_1", seconds, body, [secret, nextSecret]).split(" ")).toHaveLength(2);
  });
});

describe("parseTimelineWebhook", () => {
  it("parses an arrival at a saved place", () => {
    const { body, headers } = delivery(arrived);
    const event = parseTimelineWebhook(body, headers, secret, { now });
    expect(isStopEvent(event)).toBe(true);
    expect(event).toEqual(arrived);
    if (!isStopEvent(event)) return;
    expect(event.name).toBe("stop.arrived");
    expect(event.data.savedPlace?.name).toBe("Trader Joe's");
    expect(event.data.departure).toBeNull();
  });

  it("parses a departure the phone never saw arrive, at a guessed place", () => {
    const { body, headers } = delivery(left);
    const event = parseTimelineWebhook(body, headers, secret, { now });
    expect(event).toEqual(left);
    if (!isStopEvent(event)) return;
    expect(event.name).toBe("stop.left");
    expect(event.data.placeKind).toBe("guess");
    expect(event.data.savedPlace).toBeNull();
    expect(event.data.arrival).toBeNull();
  });

  it("parses a test from Timeline's settings and keeps its test flag", () => {
    const { body, headers } = delivery(test);
    const event = parseTimelineWebhook(body, headers, secret, { now });
    expect(isStopEvent(event) && event.data.test).toBe(true);
  });

  it("parses the verification request an MCP Events subscription gets", () => {
    const { body, headers } = delivery({ type: "verification", challenge: "c2VjcmV0LWNoYWxsZW5nZQ" });
    const request = parseTimelineWebhook(body, headers, secret, { now });
    expect(isVerificationRequest(request) && request.challenge).toBe("c2VjcmV0LWNoYWxsZW5nZQ");
  });

  it("verifies before it parses", () => {
    const { body, headers } = delivery(arrived);
    expect(failure(() => parseTimelineWebhook(body, headers, nextSecret, { now }))).toBe("no_matching_signature");
  });

  it("refuses a signed body that isn't JSON or isn't a stop event", () => {
    const notJson = "stop.arrived at Home";
    const signedText = { "webhook-id": "x", "webhook-timestamp": String(seconds), "webhook-signature": sign("x", seconds, notJson) };
    expect(failure(() => parseTimelineWebhook(notJson, signedText, secret, { now }))).toBe("invalid_body");

    for (const event of [
      { ...arrived, name: "stop.passed" },
      { ...arrived, cursor: "abc" },
      { ...arrived, data: { ...arrived.data, placeKind: "maybe" } },
      { ...arrived, data: { ...arrived.data, latitude: "40.7" } },
      { ...arrived, data: { ...arrived.data, savedPlace: { name: "Home" } } },
      { ...arrived, data: { ...arrived.data, test: "yes" } },
    ]) {
      const { body, headers } = delivery(event);
      expect(failure(() => parseTimelineWebhook(body, headers, secret, { now }))).toBe("invalid_body");
    }
  });
});
