const production = process.env.NODE_ENV === "production";
export const config = {
  production, databaseUrl: process.env.DATABASE_URL,
  origin: process.env.APP_ORIGIN || (production ? "" : "http://127.0.0.1:5173"),
  port: Number(process.env.API_PORT || 3001),
  cookieName: production ? "__Host-algoquest_session" : "algoquest_session",
  sessionMs: 7 * 24 * 60 * 60 * 1000,
};
export function validateConfig() {
  if (!config.databaseUrl) throw new Error("DATABASE_URL is required. See .env.example.");
  if (!config.origin || new URL(config.origin).origin !== config.origin) throw new Error("APP_ORIGIN must be one exact origin, without a trailing slash.");
  if (production && !config.origin.startsWith("https://")) throw new Error("Production requires HTTPS.");
}
