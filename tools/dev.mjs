import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const portIndex = args.indexOf("--port");
const previewPort = portIndex >= 0 ? Number(args[portIndex + 1]) : 8766;
const backendPort = Number(process.env.NSOROMA_BACKEND_PORT || previewPort + 1);
if (!Number.isInteger(previewPort) || previewPort < 1024 || previewPort > 65534 || backendPort === previewPort) {
  throw new Error("Choose distinct, valid preview and backend ports.");
}
const env = { ...process.env, NSOROMA_BACKEND_PORT: String(backendPort),
  NSOROMA_DEBUG: "true", NSOROMA_PUBLIC_SITE_URL: `http://127.0.0.1:${previewPort}`,
  NSOROMA_ALLOWED_ORIGINS: `http://127.0.0.1:${previewPort},http://localhost:${previewPort}`,
  NSOROMA_MAIL_INLINE_DELIVERY: "false" };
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
const python = resolve(root, "backend/.venv/bin/python");
if (existsSync(python)) {
  start(python, ["backend/manage.py", "runserver", `127.0.0.1:${backendPort}`, "--noreload"], "Mail backend");
  start(python, ["backend/manage.py", "deliver_mail", "--loop", "--interval", "3"], "Mail delivery worker");
} else {
  console.log("Mail backend is not installed. See backend/README.md; the website preview will still open.");
}
start("python3", ["tools/preview.py", "--port", String(previewPort)], "Live preview");
