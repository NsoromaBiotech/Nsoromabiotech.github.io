import { existsSync, readFileSync, writeFileSync } from "node:fs";
const target = process.argv[2] || "assets/js/config.js";
const current = existsSync(target) ? readFileSync(target, "utf8").match(/window\.NSOROMA_CONFIG\s*=\s*(\{[^;]*\})\s*;/)?.[1] : null;
const config = current ? JSON.parse(current) : { backend: "firebase", firebaseProjectId: "nsoromabiotech" };
const checkedIn = config.apiBaseUrl;
const raw = (process.env.NSOROMA_API_BASE_URL || checkedIn || "").trim();
if (raw) {
  const url = new URL(raw);
  if (url.origin !== "https://europe-west1-nsoromabiotech.cloudfunctions.net" || url.username || url.password || url.search || url.hash || !/^\/api\/?$/.test(url.pathname)) {
    throw new Error("NSOROMA_API_BASE_URL must be https://europe-west1-nsoromabiotech.cloudfunctions.net/api.");
  }
}
writeFileSync(target, "/* Public Firebase endpoint; never place credentials here. */\nwindow.NSOROMA_CONFIG = " + JSON.stringify({ ...config, backend: "firebase", firebaseProjectId: "nsoromabiotech", apiBaseUrl: raw.replace(/\/$/, "") }) + ";\n");
console.log(raw ? "Public backend endpoint configured." : "No public backend endpoint configured; direct email remains available.");
