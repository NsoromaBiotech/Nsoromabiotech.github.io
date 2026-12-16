#!/usr/bin/env node
/**
 * Nsoroma Biotech: static link & anchor checker (zero dependencies)
 *
 *   node tools/check-links.mjs
 *
 * Verifies every root-absolute / relative href, src and srcset in every page:
 *   - the target file exists (/, /foo.html, /dir/, assets…)
 *   - #fragments exist as an id in the target page
 *   - ?topic= values on /contact.html links are ones the contact form knows
 * Also flags duplicate ids, pages with ≠1 <h1>, and missing sync markers.
 * Exit code 1 when problems are found.
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep, dirname, posix } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const SKIP = new Set(["tools", "node_modules", ".git", "assets", "backend", "functions", "firebase"]);
const TOPICS = new Set(["strategic-consulting", "bioinformatics", "cheminformatics", "pipelines", "software-ai", "hpc-cloud", "training-support", "fluxlab", "genoflow", "academy", "general"]);

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const f = join(dir, n), rel = relative(ROOT, f);
    if (statSync(f).isDirectory()) { if (!SKIP.has(rel.split(sep)[0]) && !n.startsWith(".")) walk(f, out); }
    else if (n.endsWith(".html")) out.push(rel.split(sep).join("/"));
  }
  return out;
}

const pages = walk(ROOT).sort();
const idsCache = new Map();
const idsOf = (file) => {
  if (!idsCache.has(file)) {
    const html = readFileSync(join(ROOT, file), "utf8");
    idsCache.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return idsCache.get(file);
};
const resolveFile = (p) => {
  let f = p.replace(/^\//, "");
  if (f === "" || f.endsWith("/")) f += "index.html";
  return f;
};

const problems = [];
for (const page of pages) {
  const html = readFileSync(join(ROOT, page), "utf8");
  const body = html.replace(/<script[\s\S]*?<\/script>/g, "");
  const h1 = (body.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) problems.push(`${page}: has ${h1} <h1> elements`);
  for (const mk of ["head", "header", "footer"]) if (!html.includes(`<!-- @${mk}:start -->`)) problems.push(`${page}: missing @${mk} markers`);
  const ids = [...body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((v, i) => ids.indexOf(v) !== i);
  if (dup.length) problems.push(`${page}: duplicate ids ${[...new Set(dup)].join(", ")}`);
  for (const m of body.matchAll(/aria-(?:labelledby|controls)="([^"]+)"/g)) {
    for (const ref of m[1].split(/\s+/)) if (!ids.includes(ref)) problems.push(`${page}: aria reference to missing id "${ref}"`);
  }

  const refs = [...body.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1])
    .concat([...body.matchAll(/\ssrcset="([^"]+)"/g)].flatMap((m) => m[1].split(",").map((s) => s.trim().split(/\s+/)[0])))
    .concat([...body.matchAll(/url\(["']?(\/[^"')]+)["']?\)/g)].map((m) => m[1]));
  for (const raw of refs) {
    if (/^(https?:|mailto:|tel:|data:|javascript:)/.test(raw) || raw === "#") continue;
    const [pathAndQuery, frag] = raw.split("#");
    const [path, query] = pathAndQuery.split("?");
    let target;
    if (path === "") target = page; // same-page anchor
    else if (path.startsWith("/")) target = resolveFile(path);
    else target = resolveFile(posix.join(dirname(page) === "." ? "" : dirname(page), path));
    if (!existsSync(join(ROOT, target))) { problems.push(`${page}: broken link → ${raw}`); continue; }
    if (frag && /\.(html|svg)$/.test(target) && !idsOf(target).has(frag)) problems.push(`${page}: missing anchor → ${raw}`);
    if (query && target === "contact.html") {
      const topic = new URLSearchParams(query).get("topic");
      if (topic && !topic.split(",").every((t) => TOPICS.has(t))) problems.push(`${page}: unknown ?topic= value → ${raw}`);
    }
  }
}

if (problems.length) {
  console.log(problems.map((p) => "✗ " + p).join("\n"));
  console.log(`\n${problems.length} problem(s) across ${pages.length} pages`);
  process.exit(1);
}
console.log(`✓ ${pages.length} pages: all links, anchors and ids check out`);
