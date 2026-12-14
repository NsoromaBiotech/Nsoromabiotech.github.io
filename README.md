# Nsoroma Biotech

**Scientific Intelligence. Digital Innovation.**

A responsive, 38-page website for Nsoroma Biotech, an African-led scientific technology company based in Accra, Ghana. Built for the organisation’s GitHub Pages repository, with a later move to `nsoroma.bio` in mind.

The public site uses static HTML, CSS and JavaScript suitable for GitHub Pages. A separate Django backend handles online enquiries, meeting requests and interest-registration emails through Gmail SMTP. The backend needs its own runtime and persistent database; it is not executed by GitHub Pages.

## Pages

| Area | Pages |
| --- | --- |
| Main | Home, about, services, platforms, solutions, how we work, contact, register interest |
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

Open `http://127.0.0.1:8766/` in your browser and keep the command running. Saved website changes refresh the page automatically. After the backend setup in `backend/README.md`, this command starts the Django API and mail worker too. `npm run dev -- --port 8770` uses a different preview port. For a static-only preview, run `python3 tools/preview.py`; online mail needs the backend.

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

Source has been pushed to this GitHub repository. Check the Actions tab for each deployment’s outcome. The Pages workflow uses GitHub’s scoped runtime token and does not require a personal access token.

For manual branch-based hosting instead, choose **Deploy from a branch**, `main`, `/ (root)` in Pages settings and remove or disable the deployment workflow to avoid competing deployment methods. `.nojekyll` is included.

See [GitHub’s Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Interactive features

- Keyboard-accessible dropdowns and mobile navigation.
- Site search through the Search button, `⌘K` / `Ctrl K`, or `/`.
- Audience tabs, service and training filters, searchable scientific glossary.
- Browser-only lab-readiness assessment with radar profile, recommendations, reset, enquiry prefill and text download.
- Online quote/chat/meeting requests, receipt emails and owner notifications through the configured backend.
- Interest registrations with branded welcome emails, signed confirmation links and removal links.
- Interactive inventory concept, simulated genomics workflow and Academy curriculum tabs.
- Project interests preselected through `?topic=hpc-cloud,training-support`.
- SVG and high-resolution PNG logo downloads, full brand-kit ZIP and copyable palette values.
- Reduced-motion support, focus styles, skip links, responsive layouts and print styles.

## Mail and registration backend

The backend sends from **Nsoroma Biotech** using `justiceoheneamofa@gmail.com` through `smtp.gmail.com:465` with SSL. It supports the supplied `FLUX_EMAIL_*` environment variable names. The working App Password lives only in ignored, private local configuration or the backend host’s secret settings. It must never enter frontend code or the Pages deployment artifact.

Project enquiries, quote requests, discovery chats and proposed meeting times are saved before email delivery. The owner receives a notification with the visitor’s email as Reply-To; the visitor receives a receipt. Meeting requests still require availability confirmation. Interest signup sends a welcome email and owner notification without creating product accounts. The welcome includes confirmation/removal links.

See [backend setup, operation and deployment](backend/README.md). The local preview proxies the API so it can be tested at the same website URL. A background worker retries queued mail when SMTP is temporarily unavailable. SMTP connection and branded setup-test delivery were successfully checked locally on 14 December 2026.

**Production connection:** GitHub Pages cannot run Django. Deploy the backend on an SMTP-capable host with persistent storage, then set the repository Actions variable `NSOROMA_API_BASE_URL` to that backend’s HTTPS origin and rebuild Pages. Only this public URL enters `assets/js/config.js`. No production backend server has been provisioned yet. Until one is connected, the public contact form prepares an email in the visitor’s mail app, and interest registration directs visitors to email us.

A ready-to-deploy `render.yaml` provisions one small API server with persistent storage. See [the Render deployment and cost estimate](backend/DEPLOY_RENDER.md). The Pages build also preserves a confirmed backend origin checked into `assets/js/config.js`; a non-empty Actions variable overrides it.

The readiness assessment stays in the page until a visitor chooses to carry its profile to the contact form. A temporary browser-tab draft prefills that form; it is submitted only with the visitor’s completed contact details and consent. There is no advertising tracker or analytics platform. The public site has no user-login cookies; the backend administrator area has normal authentication/security cookies.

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

Mail integration: all 38 pages passed the link and asset checks, and 25 backend tests passed without contacting real recipients. Chrome checks covered quote/meeting submission, interest registration, explicit email confirmation, responsive form layouts and blocked private preview paths. Browser API responses were simulated; the separate SMTP setup test was accepted by Gmail for delivery to the owner. The Render Blueprint passed the official schema, and the production process check verified startup, background delivery, restart persistence and recovery after a failed mail worker using a temporary database and simulated email.

All 37 pages passed the local link, asset, anchor, icon and ID checker. Chrome layout checks covered every page at 1440px and 390px, with no detected page-level horizontal overflow, broken loaded images or JavaScript errors. Interactive checks covered search, topic preselection, inventory filtering, workflow simulation, assessment submission and reset, the strategy maturity model, glossary empty states, training filtering and the mobile menu. Desktop and mobile screenshots were visually reviewed and dark-card contrast corrected.

## Visual asset system

The second design pass adds locally hosted laboratory photography, a consistent Amico illustration family from Storyset, editorial image covers, sector-specific artwork and live brand-application compositions. Image provenance, source links and modification notes are in `assets/data/asset-credits.json` and `/credits.html`. Required Storyset attribution is included in the shared footer and alongside illustration features. Third-party website imagery is excluded from the logo ZIP.

The identity kit now also includes a secondary horizontal lockup without the tagline and genuine black and white single-colour versions, with transparent 4096px PNG exports. The GenoFlow preview reveals a synthetic report after the simulated workflow and downloads a JSON run record; it performs no biological analysis.

Final visual-pass verification: 74 Chrome layout checks passed across all 37 pages at desktop and mobile widths. The synthetic GenoFlow report reveal and JSON download were exercised successfully. The downloadable logo pack contains 27 files, including both the supplied identity colours and the scientific-flow extension as JSON. New 4K PNG variants were checked for 4096px width and alpha transparency.
