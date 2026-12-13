# Nsoroma Biotech

**Scientific Intelligence. Digital Innovation.**

A responsive, 37-page website for Nsoroma Biotech, an African-led scientific technology company based in Accra, Ghana. Built for the organisation’s GitHub Pages repository, with a later move to `nsoroma.bio` in mind.

The site uses HTML, CSS and JavaScript. Serving the static files requires no package installation, framework, application server or database. Node is used only for maintaining shared page components and checking the site.

## Pages

| Area | Pages |
| --- | --- |
| Main | Home, about, services, platforms, solutions, how we work, contact |
| Seven service pillars | Strategy, bioinformatics and postgraduate research, cheminformatics, pipelines, software and AI, HPC and cloud, training and support |
| Platforms | FluxLab, GenoFlow, Nsoroma Academy |
| Sector solutions | Public health, research and academia, pharma and biotech, health-tech |
| Resources | Insights hub and three articles, lab-readiness assessment, open science, research, searchable glossary, FAQ |
| Company | Partnerships, careers and associates, brand and press kit |
| Policies & credits | Privacy, website terms, image and illustration credits, custom 404 |

Product previews use synthetic data and show concepts for products in development. They do not connect to a laboratory backend or provision product accounts. No clients, customer statistics or institutional endorsements have been invented.

## Live preview

From the repository root:

```bash
npm run dev
```

Open `http://127.0.0.1:8766/` in your browser and keep the command running. Saved HTML, CSS, JavaScript and image changes refresh the page automatically. No package installation is required. You can also run `python3 tools/preview.py` directly; use `--port 8767` if the default port is occupied.

The preview server injects its refresh script only into local responses. GitHub Pages receives the original static files. Use the server rather than opening HTML files directly: the organisation site uses root-relative paths such as `/assets/...`.

## Edit and validate

```bash
node tools/sync.mjs
node tools/check-links.mjs
```

Edit shared headers, footers and metadata in `tools/partials/`. Edit page content in its HTML file. The sync script injects the shared partials, marks active navigation, refreshes asset hashes, and generates the search index, sitemap and robots file. Run it after changing shared CSS or scripts. Read `tools/COMPONENTS.md` before adding a page.

The link checker checks local assets, page anchors, SVG icon references, duplicate IDs, accessible control references, contact topics and the single main heading on each page. The GitHub workflow also checks JavaScript syntax.

## Publish to GitHub Pages

The prepared workflow is `.github/workflows/pages.yml`. It validates pull requests, and validates and deploys pushes to `main`. It publishes only public website files, leaving development tools out of the deployment artifact.

1. Sign in to GitHub with access to `NsoromaBiotech/Nsoromabiotech.github.io`.
2. In the repository’s **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source.
3. Commit the site files and push to `main`.
4. Check the **Validate and deploy GitHub Pages** workflow in the Actions tab. A successful deployment provides the live URL.

Expected organisation-site address: `https://nsoromabiotech.github.io/`.

Publication has not been performed from this workspace. At handover, GitHub CLI was not authenticated and the local repository had no commits. The prepared workflow does not require a personal access token; GitHub supplies its scoped Actions token at runtime.

For manual branch-based hosting instead, choose **Deploy from a branch**, `main`, `/ (root)` in Pages settings and remove or disable the deployment workflow to avoid competing deployment methods. `.nojekyll` is included.

See [GitHub’s Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Interactive features

- Keyboard-accessible dropdowns and mobile navigation.
- Site search through the Search button, `⌘K` / `Ctrl K`, or `/`.
- Audience tabs, service and training filters, searchable scientific glossary.
- Browser-only lab-readiness assessment with radar profile, recommendations, reset, email and text download.
- Interactive inventory concept, simulated genomics workflow and Academy curriculum tabs.
- Project interests preselected through `?topic=hpc-cloud,training-support`.
- SVG and high-resolution PNG logo downloads, full brand-kit ZIP and copyable palette values.
- Reduced-motion support, focus styles, skip links, responsive layouts and print styles.

## Contact behaviour

Contact links use the founder’s publicly listed address, `justiceoheneamofa@gmail.com`, until a company mailbox is confirmed. The enquiry form validates the brief and opens a prepared email in the visitor’s email app; the visitor still presses Send there. A separate download button creates a local text brief. The site does not claim that an email was sent.

To use a confirmed company mailbox, replace the address in the shared partials, page content, `assets/js/main.js` and `assets/js/pages/*.js`, then run the sync script.

To receive form submissions directly later, configure a real form endpoint using the existing `data-endpoint` option on `form[data-mailto-form]`, test delivery and failure handling, and update the privacy page to describe that processing. No endpoint or service credential is embedded in this version.

Assessment answers and preview interactions stay in the current page. There is no analytics platform, advertising tracker, login or browser-storage persistence. Hosting and font requests still reach GitHub Pages and Google Fonts.

## Future domain and infrastructure

When `nsoroma.bio` is ready:

1. Configure the domain and its DNS through GitHub Pages using GitHub’s current instructions.
2. Add a `CNAME` file containing the domain, and change `SITE_URL` in `tools/sync.mjs`.
3. Update the absolute organisation URLs in page JSON-LD, then run the sync script.
4. Recheck canonical tags, social previews, sitemap, mail delivery and HTTPS.

There is no dependency on GitHub-specific browser APIs. The same static output can be served by another static host or reverse proxy. Operational versions of the product family will need their own API, identity, database and infrastructure work; the marketing site can remain independently hosted.

## Identity and source context

The existing supplied logo masters and brand-board palette are preserved: deep navy `#0B2D58`, royal blue `#2563EB`, gold `#F4B400`, emerald `#22C55E` and mist `#F3F4F6`. Typography uses Montserrat, Inter and JetBrains Mono, with system fallbacks. The brand page includes application concepts and downloadable assets.

Reference context: [Sequity](https://www.sequity.bio/) for the service model and [Justice Ohene Amofa’s public portfolio](https://iamamofa.github.io/) for founder background and project provenance. These references do not imply a commercial relationship or institutional endorsement.

## Verification completed

All 37 pages passed the local link, asset, anchor, icon and ID checker. Chrome layout checks covered every page at 1440px and 390px, with no detected page-level horizontal overflow, broken loaded images or JavaScript errors. Interactive checks covered search, topic preselection, inventory filtering, workflow simulation, assessment submission and reset, the strategy maturity model, glossary empty states, training filtering and the mobile menu. Desktop and mobile screenshots were visually reviewed and dark-card contrast corrected.

## Visual asset system

The second design pass adds locally hosted laboratory photography, a consistent Amico illustration family from Storyset, editorial image covers, sector-specific artwork and live brand-application compositions. Image provenance, source links and modification notes are in `assets/data/asset-credits.json` and `/credits.html`. Required Storyset attribution is included in the shared footer and alongside illustration features. Third-party website imagery is excluded from the logo ZIP.

The identity kit now also includes a secondary horizontal lockup without the tagline and genuine black and white single-colour versions, with transparent 4096px PNG exports. The GenoFlow preview reveals a synthetic report after the simulated workflow and downloads a JSON run record; it performs no biological analysis.

Final visual-pass verification: 74 Chrome layout checks passed across all 37 pages at desktop and mobile widths. The synthetic GenoFlow report reveal and JSON download were exercised successfully. The downloadable logo pack contains 27 files, including both the supplied identity colours and the scientific-flow extension as JSON. New 4K PNG variants were checked for 4096px width and alpha transparency.
