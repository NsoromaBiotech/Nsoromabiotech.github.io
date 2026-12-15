import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const cli = resolve(root, "node_modules/firebase-tools/lib/bin/firebase.js");
const run = args => {
  const result = spawnSync(process.execPath, [cli, ...args, "--project", "nsoromabiotech"], { cwd: root, stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status || 1);
};
run(["deploy", "--only", "firestore,functions"]);
const base = "https://europe-west1-nsoromabiotech.cloudfunctions.net/api";
let healthy = false;
for (let attempt = 0; attempt < 6; attempt++) {
  try {
    const response = await fetch(`${base}/api/health/`, { signal: AbortSignal.timeout(10000) });
    const data = await response.json();
    healthy = response.ok && data.service === "Nsoroma Biotech Firebase" && data.database === "firestore";
  } catch { /* Newly deployed functions can take a moment to become reachable. */ }
  if (healthy) break;
  await new Promise(resolve => setTimeout(resolve, 2000));
}
if (!healthy) throw new Error("Deployment finished but the API health check failed. Public configuration has not been changed.");
writeFileSync(resolve(root, "assets/js/config.js"), "/* Public Firebase endpoint. Credentials belong in Secret Manager. */\nwindow.NSOROMA_CONFIG = " + JSON.stringify({ backend: "firebase", firebaseProjectId: "nsoromabiotech", apiBaseUrl: base }) + ";\n");
const sync = spawnSync(process.execPath, ["tools/sync.mjs"], { cwd: root, stdio: "inherit" });
if (sync.status !== 0) process.exit(sync.status || 1);
console.log("Firebase API verified and public configuration updated. Publish the website changes through GitHub Pages.");
