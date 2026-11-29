export class HttpError extends Error {
  constructor(status, message, fields) { super(message); this.status = status; this.fields = fields; }
}
export function object(value) {
  if (!value || Array.isArray(value) || typeof value !== "object") throw new HttpError(400, "A JSON object is required.");
  return value;
}
export function onlyFields(value, allowed) {
  object(value);
  if (Object.keys(value).some(k => !allowed.includes(k))) throw new HttpError(400, "Unsupported request fields.");
}
export function uuid(value) { return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }

