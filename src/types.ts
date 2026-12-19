/**
 * The events Timeline sends when the person's iPhone sees them arrive somewhere or leave.
 * Kept in step with `web/lib/events/schema.ts` and `web/lib/events/deliver.ts` in the Timeline repository.
 */

export const stopEventNames = ["stop.arrived", "stop.left"] as const;
export type StopEventName = (typeof stopEventNames)[number];

/** How sure Timeline is of the place: `saved` and `chosen` are certain or the person's own; `guess` is a guess. */
export const placeKinds = ["saved", "chosen", "named", "guess", "address"] as const;
export type PlaceKind = (typeof placeKinds)[number];

export interface SavedPlace {
  id: string;
  /** As the person named it in the app, such as "Home" or "Work". */
  name: string;
}

export interface StopEventData {
  /** An ID for the stay, or for the stop when the phone didn't see the stay itself. Arriving and leaving share it. */
  visitId: string;
  /** The place as the tools write it, such as "Home (saved place)" or "probably Blue Bottle Coffee". */
  place: string;
  placeKind: PlaceKind;
  /** The saved place the stop was at, if any. */
  savedPlace: SavedPlace | null;
  latitude: number;
  longitude: number;
  /** The IANA time zone the phone was in at the stop, such as "America/New_York". */
  timeZone: string;
  /** ISO 8601; null when the phone never saw the arrival. */
  arrival: string | null;
  /** ISO 8601; null for an arrival. */
  departure: string | null;
  /** When the phone's upload reached Timeline, ISO 8601. */
  uploadedAt: string;
  /** One sentence, such as "Left Home (saved place) at 08:12 after 10 h 3 min." */
  summary: string;
  /** Sent with every event, so a receiver never reads one as more certain than it is. */
  caveat: string;
  /** True for a test sent from Timeline's settings: nothing happened. */
  test?: boolean;
}

/** The JSON body of every delivery. */
export interface StopEvent {
  eventId: string;
  name: StopEventName;
  /** When the stop began or ended, ISO 8601. */
  timestamp: string;
  data: StopEventData;
  /** Always null: Timeline's events can't be replayed from a cursor. */
  cursor: null;
}

/**
 * Sent once to an MCP Events subscriber's callback before the first event. Answer it with HTTP 200 and
 * `{"challenge": "<the same string>"}`. Webhooks added on timeline.place never get one.
 */
export interface VerificationRequest {
  type: "verification";
  challenge: string;
}

export function isStopEventName(value: unknown): value is StopEventName {
  return typeof value === "string" && (stopEventNames as readonly string[]).includes(value);
}

export function isPlaceKind(value: unknown): value is PlaceKind {
  return typeof value === "string" && (placeKinds as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const isString = (value: unknown): value is string => typeof value === "string";
const isStringOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

function isSavedPlace(value: unknown): value is SavedPlace | null {
  return value === null || (isRecord(value) && isString(value.id) && isString(value.name));
}

export function isStopEventData(value: unknown): value is StopEventData {
  return (
    isRecord(value) &&
    isString(value.visitId) &&
    isString(value.place) &&
    isPlaceKind(value.placeKind) &&
    isSavedPlace(value.savedPlace) &&
    isFiniteNumber(value.latitude) &&
    isFiniteNumber(value.longitude) &&
    isString(value.timeZone) &&
    isStringOrNull(value.arrival) &&
    isStringOrNull(value.departure) &&
    isString(value.uploadedAt) &&
    isString(value.summary) &&
    isString(value.caveat) &&
    (value.test === undefined || typeof value.test === "boolean")
  );
}

export function isStopEvent(value: unknown): value is StopEvent {
  return (
    isRecord(value) &&
    isString(value.eventId) &&
    isStopEventName(value.name) &&
    isString(value.timestamp) &&
    value.cursor === null &&
    isStopEventData(value.data)
  );
}

export function isVerificationRequest(value: unknown): value is VerificationRequest {
  return isRecord(value) && value.type === "verification" && isString(value.challenge);
}
