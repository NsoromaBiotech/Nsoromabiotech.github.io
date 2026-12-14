import { existsSync, readFileSync, writeFileSync } from "node:fs";
const target = process.argv[2] || "assets/js/config.js";
const current = existsSync(target) ? readFileSync(target, "utf8").match(/window\.NSOROMA_CONFIG\s*=\s*(\{[^;]*\})\s*;/)?.[1] : null;
const checkedIn = current ? JSON.parse(current).apiBaseUrl : "";
const raw = (process.env.NSOROMA_API_BASE_URL || checkedIn || "").trim();
if (raw) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new Error("NSOROMA_API_BASE_URL must be an HTTPS backend URL without credentials, query or fragment.");
  }
}
writeFileSync(target, "/* Public backend endpoint; never place SMTP credentials here. */\nwindow.NSOROMA_CONFIG = " + JSON.stringify({ apiBaseUrl: raw.replace(/\/$/, "") }) + ";\n");
console.log(raw ? "Public backend endpoint configured." : "No public backend endpoint configured; direct email remains available.");
