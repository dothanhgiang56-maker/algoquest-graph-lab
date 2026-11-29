import { spawn } from "node:child_process";
const processes = [
  spawn(process.execPath, ["--env-file=.env", "server/index.js"], { stdio: "inherit" }),
  spawn(process.execPath, ["--env-file=.env", "server/judge/worker.js"], { stdio: "inherit" }),
  spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "5173", "--strictPort"], { stdio: "inherit" }),
];
let closing = false;
function close(code = 0) {
  if (closing) return; closing = true;
  for (const p of processes) p.kill("SIGTERM");
  setTimeout(() => process.exit(code), 600);
}
process.on("SIGINT", () => close());
process.on("SIGTERM", () => close());
for (const p of processes) p.on("exit", code => close(code || 0));

