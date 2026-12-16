import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { context } from "esbuild";

const root = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const portIndex = args.indexOf("--port");
const previewPort = portIndex >= 0 ? Number(args[portIndex + 1]) : 8766;
if (!Number.isInteger(previewPort) || previewPort < 1024 || previewPort > 65534 || [4000, 8080, 9099].includes(previewPort)) {
  throw new Error("Choose a preview port distinct from Firebase emulator ports 4000, 8080 and 9099.");
}
const env = { ...process.env };
const children = [];
let stopping = false;
let bundler;
function start(binary, parameters, name) {
  const child = spawn(binary, parameters, { cwd: root, env, stdio: "inherit" });
  children.push(child);
  child.on("error", error => console.error(`${name}: ${error.message}`));
  child.on("exit", code => {
    if (!stopping && code) console.error(`${name} stopped (${code}).`);
  });
  return child;
}
function stop() {
  if (stopping) return;
  stopping = true;
  void bundler?.dispose();
  children.forEach(child => child.kill("SIGTERM"));
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("exit", stop);
const cli = resolve(root, "node_modules/firebase-tools/lib/bin/firebase.js");
if (!existsSync(cli)) throw new Error("Run npm ci to install Firebase tools before starting the preview.");
bundler = await context({ entryPoints: [resolve(root, "firebase/client.mjs")], bundle: true, format: "esm", minify: true,
  outfile: resolve(root, "assets/js/firebase-spark.js"), target: "es2022", legalComments: "eof" });
await bundler.watch();
start(process.execPath, [cli, "emulators:start", "--project", "demo-nsoromabiotech", "--only", "auth,firestore"], "Firebase emulators");
console.log("Firebase Spark development uses local Authentication and Firestore emulators. No email is sent.");
start("python3", ["tools/preview.py", "--port", String(previewPort)], "Live preview");
