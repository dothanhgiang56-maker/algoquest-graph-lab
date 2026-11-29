const loopbackHosts = ["127.0.0.1", "localhost", "[::1]"];

// Local aliases refer to the same development app, on the configured port only.
// Production never inherits these aliases or trusts a request's Host header.
export function allowedOrigins({ origin, production }) {
  const allowed = new Set([origin]);
  if (!production) {
    const configured = new URL(origin);
    if (loopbackHosts.includes(configured.hostname)) {
      for (const hostname of loopbackHosts) {
        const alias = new URL(configured);
        alias.hostname = hostname;
        allowed.add(alias.origin);
      }
    }
  }
  return allowed;
}

export function isApplicationRequest(headers, settings) {
  return typeof headers.origin === "string" &&
    headers["sec-fetch-site"] !== "cross-site" &&
    allowedOrigins(settings).has(headers.origin);
}
