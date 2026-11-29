import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const origin = new URL(env.APP_ORIGIN || "http://127.0.0.1:5173");
  const localServer = {
    host: "127.0.0.1",
    port: Number(origin.port || (origin.protocol === "https:" ? 443 : 80)),
    strictPort: true,
    proxy: { "/api": { target: "http://127.0.0.1:" + (env.API_PORT || "3001") } },
  };
  return { server: localServer, preview: localServer };
});
