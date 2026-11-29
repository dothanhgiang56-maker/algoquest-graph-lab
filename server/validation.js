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
export function accountFields(value, registration = false) {
  object(value);
  const errors = {}, result = {};
  if (registration) {
    result.username = typeof value.username === "string" ? value.username.trim().toLowerCase() : "";
    if (!/^[a-z0-9_]{3,24}$/.test(result.username)) errors.username = "Use 3–24 letters, numbers or underscores.";
    if (typeof value.password !== "string" || value.password.length < 12 || value.password.length > 128)
      errors.password = "Use a password with 12–128 characters.";
    if (value.password !== value.confirmPassword) errors.confirmPassword = "Passwords do not match.";
  }
  result.email = typeof value.email === "string" ? value.email.trim().toLowerCase() : "";
  if (result.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email)) errors.email = "Enter a valid email address.";
  const phone = typeof value.phoneNumber === "string" ? value.phoneNumber.trim() : "";
  result.phoneNumber = /^[+\d ()-]+$/.test(phone) ? phone.replace(/[ ()-]/g, "") : "";
  if (!/^\+[1-9]\d{7,14}$/.test(result.phoneNumber)) errors.phoneNumber = "Include the country code, for example +84901234567.";
  const parts = [value.day, value.month, value.year].map(String);
  const [d, m, y] = parts.map(Number);
  const birth = new Date(Date.UTC(y, m - 1, d));
  if (!parts.every(p => /^\d{1,4}$/.test(p)) || y < 1900 || y > new Date().getUTCFullYear() ||
      birth.getUTCDate() !== d || birth.getUTCMonth() !== m - 1 || birth.getUTCFullYear() !== y ||
      birth.toISOString().slice(0, 10) > new Date().toISOString().slice(0, 10))
    errors.dateOfBirth = "Enter a valid date of birth that is not in the future.";
  if (Object.keys(errors).length) throw new HttpError(400, "Please check the highlighted fields.", errors);
  result.dateOfBirth = birth.toISOString().slice(0, 10);
  return result;
}
export function uuid(value) { return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
