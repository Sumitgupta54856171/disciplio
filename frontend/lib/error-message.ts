type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as UnknownRecord : null;
}

function cleanMessages(value: unknown): string[] {
  if (typeof value === "string") return value.trim() ? [value.trim()] : [];
  if (Array.isArray(value)) return value.flatMap(cleanMessages);
  const record = asRecord(value);
  if (!record) return [];
  return cleanMessages(record.message ?? record.msg);
}

function fieldLabel(record: UnknownRecord): string {
  const field = record.field ?? record.path ?? record.property ?? record.param ?? record.key;
  if (typeof field === "string" || typeof field === "number") return String(field);
  if (Array.isArray(field)) return field.filter((part): part is string | number => typeof part === "string" || typeof part === "number").join(".");
  return "";
}

function detailMessages(value: unknown): string[] {
  if (typeof value === "string") return value.trim() ? [value.trim()] : [];
  if (Array.isArray(value)) return value.flatMap(detailMessages);
  const record = asRecord(value);
  if (!record) return [];

  const label = fieldLabel(record);
  const own = cleanMessages(record.message ?? record.msg);
  const constraints = asRecord(record.constraints);
  const constraintMessages = constraints ? Object.values(constraints).flatMap(cleanMessages) : [];
  const nested = [record.details, record.errors, record.children].flatMap((item) => item === undefined ? [] : detailMessages(item));
  const messages = [...own, ...constraintMessages, ...nested];

  if (messages.length) {
    return messages.map((message) => label && !message.toLowerCase().startsWith(`${label.toLowerCase()}:`) ? `${label}: ${message}` : message);
  }

  if (label) return [];

  // Validation payloads are sometimes keyed by field rather than returned as issue objects.
  const entries = Object.entries(record).filter(([key]) => !["code", "status", "statusCode", "requestId", "type", "location", "value"].includes(key));
  return entries.flatMap(([key, item]) => detailMessages(item).map((message) => `${key}: ${message}`));
}

function unique(messages: string[]): string[] {
  return messages.filter((message, index) => message && messages.indexOf(message) === index);
}

/** Extracts only human-readable strings from known API error shapes. */
export function extractErrorMessage(body: unknown, fallback: string): string {
  if (typeof body === "string" && body.trim()) return body.trim();
  const record = asRecord(body);
  if (!record) return fallback;

  const nestedError = asRecord(record.error);
  const primary = unique(nestedError
    ? [...cleanMessages(nestedError.message ?? nestedError.msg), ...cleanMessages(record.message ?? record.msg)]
    : cleanMessages(record.message ?? record.msg));
  const legacy = primary.length ? [] : cleanMessages(record.error);
  const detailSource = nestedError?.details ?? nestedError?.errors ?? record.details ?? record.errors;
  const details = unique(detailMessages(detailSource));
  const message = unique([...primary, ...legacy, ...details]).join(" ");
  return message || fallback;
}
