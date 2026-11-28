import { copyFile, cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const bundle = fileURLToPath(
  import.meta.resolve("@live-codes/clang-wasm/iife/toolchain"),
);
const pkg = dirname(dirname(bundle));
const dest = fileURLToPath(new URL("../public/compiler/", import.meta.url));
await mkdir(dest, { recursive: true });
await cp(join(pkg, "assets/bin"), join(dest, "bin"), { recursive: true });
await copyFile(
  join(pkg, "assets/runtime-manifest.v1.json"),
  join(dest, "runtime-manifest.v1.json"),
);
const worker = await readFile(
  new URL("../src/cpp/compiler-worker.js", import.meta.url),
  "utf8",
);
await writeFile(
  join(dest, "worker.js"),
  (await readFile(bundle, "utf8")) + "\n" + worker,
);
const notices = [];
for (const path of [
  join(pkg, "LICENSE"),
  join(pkg, "THIRD-PARTY-NOTICES.md"),
  "node_modules/@wasm-idle/llvm-core/LICENSE.llvm.txt",
  "node_modules/@wasm-idle/llvm-core/LICENSE.emscripten.txt",
  "node_modules/fflate/LICENSE",
  "node_modules/@bjorn3/browser_wasi_shim/LICENSE-MIT",
])
  notices.push(
    path.split(/[\\/]/).slice(-3).join("/") +
      "\n" +
      (await readFile(path, "utf8")),
  );
await writeFile(join(dest, "NOTICES.txt"), notices.join("\n\n"));
