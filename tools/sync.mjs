#!/usr/bin/env node
/**
 * Nsoroma Biotech: site sync (zero dependencies, Node 18+)
 *
 *   node tools/sync.mjs                 # all pages + search index + sitemap
 *   node tools/sync.mjs about.html ...  # only the listed pages (no index/sitemap rebuild)
 *
 * 1. Injects the shared partials into every page between marker comments:
 *      <!-- @head:start --> … <!-- @head:end -->      (tools/partials/head.html)
 *      <!-- @header:start --> … <!-- @header:end -->  (tools/partials/header.html)
 *      <!-- @footer:start --> … <!-- @footer:end -->  (tools/partials/footer.html)
 *    Head placeholders ({{TITLE}}, {{DESCRIPTION}}, {{URL}}, …) are filled from
 *    each page's <title> and <meta name="description">.
 * 2. Marks the current nav item (body[data-section] ↔ [data-nav], exact href ↔ aria-current).
 * 3. Cache-busts main.css / main.js with a content hash.
 * 4. Regenerates assets/data/search.json (⌘K palette) and sitemap.xml.
 *
 * To move to the custom domain, change SITE_URL below and re-run.
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const SITE_URL = "https://nsoromabiotech.github.io";
const DEFAULT_OG = "/assets/img/og-image.png";
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const SKIP_DIRS = new Set(["tools", "node_modules", ".git", "assets", "backend", "functions", "firebase"]);

const read = (p) => readFileSync(join(ROOT, p), "utf8");
const hash = (p) => createHash("md5").update(readFileSync(join(ROOT, p))).digest("hex").slice(0, 8);
const esc = (s) => String(s).replace(/&(?!amp;|lt;|gt;|quot;|#\d+;)/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const strip = (s) => String(s).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = relative(ROOT, full);
    if (statSync(full).isDirectory()) {
      if (!SKIP_DIRS.has(rel.split(sep)[0]) && !name.startsWith(".")) walk(full, out);
    } else if (name.endsWith(".html")) out.push(rel.split(sep).join("/"));
  }
  return out;
}

const partials = {
  head: read("tools/partials/head.html"),
  header: read("tools/partials/header.html"),
  footer: read("tools/partials/footer.html"),
};
const CSS_V = hash("assets/css/main.css") + hash("assets/css/pages/experience.css") + hash("assets/css/pages/visuals.css");
const JS_V = hash("assets/js/main.js") + hash("assets/js/pages/experience.js") + hash("assets/js/mailing.js") + hash("assets/js/config.js") + hash("assets/js/firebase-spark.js");

function urlFor(file) {
  if (file === "index.html") return "/";
  return "/" + file;
}

function replaceBlock(html, name, content, file) {
  const re = new RegExp(`(<!-- @${name}:start -->)[\\s\\S]*?(<!-- @${name}:end -->)`);
  if (!re.test(html)) { console.warn(`  ! ${file}: missing @${name} markers`); return html; }
  return html.replace(re, `$1\n${content}\n$2`);
}

// body[data-section] → top-level nav group it belongs to
const NAV_GROUP = {
  about: "company", "how-we-work": "company", partners: "company", careers: "company", brand: "company",
  insights: "resources", resources: "resources",
};
function headerFor(rawSection, url) {
  let h = partials.header;
  const section = NAV_GROUP[rawSection] || rawSection;
  if (section) {
    h = h.replace(new RegExp(`(class="nav__link)("[^>]*data-nav="${section}")`, "g"), "$1 is-current$2");
  }
  // exact page match on nav + menu links
  h = h.replace(/<a class="(nav__link|menu__link)" href="([^"]+)"/g, (m, cls, href) =>
    href === url ? `<a class="${cls}" href="${href}" aria-current="page"` : m);
  return h;
}

const only = process.argv.slice(2).map((f) => f.replace(/^\.?\//, ""));
const pages = only.length ? only : walk(ROOT).sort();
const search = [];
const sitemap = [];
const today = new Date().toISOString().slice(0, 10);

for (const file of pages) {
  let html = read(file);
  const title = strip((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "Nsoroma Biotech");
  const desc = strip((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "");
  const section = (html.match(/<body[^>]*data-section="([^"]+)"/) || [])[1] || "";
  const ogType = (html.match(/<meta name="nsoroma:og-type" content="([^"]+)"/) || [])[1] || "website";
  const ogImg = (html.match(/<meta name="nsoroma:image" content="([^"]+)"/) || [])[1] || DEFAULT_OG;
  const keywords = (html.match(/<meta name="keywords" content="([^"]*)"/) || [])[1] || "";
  const url = urlFor(file);
  const abs = SITE_URL + (url === "/" ? "/" : url);

  const head = partials.head
    .replaceAll("{{TITLE}}", esc(title))
    .replaceAll("{{DESCRIPTION}}", esc(desc))
    .replaceAll("{{URL}}", abs)
    .replaceAll("{{OG_TYPE}}", ogType)
    .replaceAll("{{OG_IMAGE}}", ogImg.startsWith("http") ? ogImg : SITE_URL + ogImg)
    .replaceAll("{{CSS_V}}", CSS_V)
    .replaceAll("{{JS_V}}", JS_V);

  html = replaceBlock(html, "head", head, file);
  html = replaceBlock(html, "header", headerFor(section, url), file);
  html = replaceBlock(html, "footer", partials.footer, file);
  writeFileSync(join(ROOT, file), html);

  if (file === "404.html") continue;
  const isLegal = /^(privacy|terms)\.html$/.test(file);
  sitemap.push({ loc: abs, pri: url === "/" ? "1.0" : file.includes("/") ? "0.7" : isLegal ? "0.3" : "0.8" });

  const group = file.startsWith("services/") || file === "services.html" ? "Services"
    : file.startsWith("platforms/") || file === "platforms.html" ? "Platforms"
    : file.startsWith("insights/") ? "Insights" : "Pages";
  const short = title.replace(/\s*[·|–-]\s*Nsoroma Biotech\s*$/i, "");
  search.push({ t: short, d: desc, u: url, g: group, k: keywords });

  // section-level entries: <h2 id="…">
  const main = (html.match(/<main[\s\S]*?<\/main>/) || [""])[0];
  for (const m of main.matchAll(/<(section|div|article)[^>]*\sid="([^"]+)"[^>]*>[\s\S]*?<h2[^>]*>([\s\S]*?)<\/h2>/g)) {
    const text = strip(m[3]);
    if (text && text.length < 90) search.push({ t: text, d: `On ${short}`, u: `${url}#${m[2]}`, g: "Sections", p: short });
  }
}

if (only.length) { console.log(`✓ synced ${pages.length} page(s) · css ${CSS_V} · js ${JS_V}`); process.exit(0); }
writeFileSync(join(ROOT, "assets/data/search.json"), JSON.stringify(search));
writeFileSync(join(ROOT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  sitemap.map((s) => `  <url><loc>${s.loc}</loc><lastmod>${today}</lastmod><priority>${s.pri}</priority></url>`).join("\n") +
  `\n</urlset>\n`);
writeFileSync(join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

console.log(`✓ synced ${pages.length} pages · css ${CSS_V} · js ${JS_V} · ${search.length} search entries`);
