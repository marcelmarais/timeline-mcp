import { createHmac, timingSafeEqual } from "node:crypto";
import { isStopEvent, isVerificationRequest, type StopEvent, type VerificationRequest } from "./types.ts";

// Standard Webhooks (https://www.standardwebhooks.com/): the signature is an HMAC-SHA256 of
// `{webhook-id}.{webhook-timestamp}.{raw body}`, keyed with the base64-decoded part of a `whsec_` secret.

export type WebhookErrorCode =
  | "missing_header"
  | "invalid_secret"
  | "invalid_timestamp"
  | "timestamp_too_old"
  | "timestamp_too_new"
  | "no_matching_signature"
  | "invalid_body";

export class WebhookVerificationError extends Error {
  readonly code: WebhookErrorCode;

  constructor(code: WebhookErrorCode, message: string) {
    super(message);
    this.name = "WebhookVerificationError";
    this.code = code;
  }
}

/** A Fetch `Headers` object, or a plain object such as Node's `IncomingMessage.headers`. */
export type WebhookHeaders = Headers | Record<string, string | string[] | undefined>;

export interface VerifyOptions {
  /** How far the `webhook-timestamp` may be from now, either way, in seconds. Default 300. */
  toleranceSeconds?: number;
  /** The current time, for tests. */
  now?: Date;
}

/** Every delivery is signed with one secret, or with each of them while a secret is being rotated. */
export type WebhookSecret = string | readonly string[];

export const defaultToleranceSeconds = 300;

const base64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

function secretKey(secret: string): Buffer {
  const encoded = secret.startsWith("whsec_") ? secret.slice("whsec_".length) : null;
  if (!encoded || !base64.test(encoded)) {
    throw new WebhookVerificationError("invalid_secret", "The signing secret must be whsec_ followed by base64.");
  }
  return Buffer.from(encoded, "base64");
}

function header(headers: WebhookHeaders, name: string): string | null {
  if (typeof (headers as Headers).get === "function") return (headers as Headers).get(name);
  const record = headers as Record<string, string | string[] | undefined>;
  const key = Object.keys(record).find((candidate) => candidate.toLowerCase() === name);
  const value = key === undefined ? undefined : record[key];
  if (Array.isArray(value)) return value.join(" ");
  return value ?? null;
}

function required(headers: WebhookHeaders, name: string): string {
  const value = header(headers, name)?.trim();
  if (!value) throw new WebhookVerificationError("missing_header", `The ${name} header is missing.`);
  return value;
}

function bytes(body: string | Uint8Array): Buffer {
  return typeof body === "string" ? Buffer.from(body, "utf8") : Buffer.from(body.buffer, body.byteOffset, body.byteLength);
}

function digest(key: Buffer, id: string, timestamp: string, body: Buffer): Buffer {
  return createHmac("sha256", key).update(`${id}.${timestamp}.`).update(body).digest();
}

/**
 * Builds a `webhook-signature` header value. Timeline signs for you; this is for tests and local replays.
 * Several secrets give several space-separated signatures, as Timeline sends during a rotation.
 */
export function signWebhook(id: string, timestamp: number, body: string | Uint8Array, secret: WebhookSecret): string {
  const secrets = typeof secret === "string" ? [secret] : secret;
  return secrets
    .map((each) => `v1,${digest(secretKey(each), id, String(timestamp), bytes(body)).toString("base64")}`)
    .join(" ");
}

/**
 * Checks that a delivery came from Timeline, unchanged, within the tolerance. Pass the raw body exactly as it was
 * received: parsing and re-serialising the JSON changes the bytes and breaks the signature.
 *
 * Throws a `WebhookVerificationError` when the delivery should be refused.
 */
export function verifyWebhookSignature(
  rawBody: string | Uint8Array,
  headers: WebhookHeaders,
  secret: WebhookSecret,
  { toleranceSeconds = defaultToleranceSeconds, now = new Date() }: VerifyOptions = {},
): void {
  const keys = (typeof secret === "string" ? [secret] : secret).map(secretKey);
  if (keys.length === 0) throw new WebhookVerificationError("invalid_secret", "No signing secret was given.");

  const id = required(headers, "webhook-id");
  const timestamp = required(headers, "webhook-timestamp");
  const signatures = required(headers, "webhook-signature");

  if (!/^\d{1,12}$/.test(timestamp)) {
    throw new WebhookVerificationError("invalid_timestamp", "The webhook-timestamp header isn't unix seconds.");
  }
  const age = Math.floor(now.getTime() / 1000) - Number(timestamp);
  if (age > toleranceSeconds) {
    throw new WebhookVerificationError("timestamp_too_old", `The delivery was signed ${age} s ago.`);
  }
  if (age < -toleranceSeconds) {
    throw new WebhookVerificationError("timestamp_too_new", `The delivery is signed ${-age} s in the future.`);
  }

  const body = bytes(rawBody);
  const expected = keys.map((key) => digest(key, id, timestamp, body));
  const received = signatures
    .split(" ")
    .filter((part) => part.startsWith("v1,"))
    .map((part) => Buffer.from(part.slice(3), "base64"));

  const matches = received.some((signature) =>
    expected.some((wanted) => signature.length === wanted.length && timingSafeEqual(signature, wanted)),
  );
  if (!matches) {
    throw new WebhookVerificationError("no_matching_signature", "No signature matches the signing secret.");
  }
}

export type TimelineWebhook = StopEvent | VerificationRequest;

/**
 * Verifies a delivery, then parses its body as a Timeline `stop.arrived` or `stop.left` event, or the one-off
 * verification request an MCP Events subscription gets. Throws a `WebhookVerificationError` otherwise.
 */
export function parseTimelineWebhook(
  rawBody: string | Uint8Array,
  headers: WebhookHeaders,
  secret: WebhookSecret,
  options?: VerifyOptions,
): TimelineWebhook {
  verifyWebhookSignature(rawBody, headers, secret, options);
  let body: unknown;
  try {
    body = JSON.parse(bytes(rawBody).toString("utf8"));
  } catch {
    throw new WebhookVerificationError("invalid_body", "The body isn't JSON.");
  }
  if (isStopEvent(body) || isVerificationRequest(body)) return body;
  throw new WebhookVerificationError("invalid_body", "The body isn't a Timeline stop event.");
}
