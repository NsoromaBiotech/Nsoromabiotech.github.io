import { spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const portIndex = args.indexOf("--port");
const previewPort = portIndex >= 0 ? Number(args[portIndex + 1]) : 8766;
if (!Number.isInteger(previewPort) || previewPort < 1024 || previewPort > 65534 || [4000, 5001, 8080].includes(previewPort)) {
  throw new Error("Choose a preview port distinct from Firebase emulator ports 4000, 5001 and 8080.");
}
const env = { ...process.env, PUBLIC_SITE_URL: `http://127.0.0.1:${previewPort}`,
  NSOROMA_API_PROXY_URL: "http://127.0.0.1:5001/demo-nsoromabiotech/europe-west1/api" };
const children = [];
let stopping = false;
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
  children.forEach(child => child.kill("SIGTERM"));
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("exit", stop);
const cli = resolve(root, "node_modules/firebase-tools/lib/bin/firebase.js");
if (!existsSync(cli)) throw new Error("Run npm ci to install Firebase tools before starting the preview.");
const secrets = resolve(root, "functions/.secret.local");
if (!existsSync(secrets)) writeFileSync(secrets, "TOKEN_SECRET=local-emulator-only-secret\nSMTP_PASSWORD=not-used-by-emulator\n", { mode: 0o600 });
start(process.execPath, [cli, "emulators:start", "--project", "demo-nsoromabiotech", "--only", "firestore,functions"], "Firebase emulators");
console.log("Firebase emulators store development data locally and simulate email. No real emails are sent.");
start("python3", ["tools/preview.py", "--port", String(previewPort)], "Live preview");
