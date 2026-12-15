# Nsoroma Biotech

**Scientific Intelligence. Digital Innovation.**

A responsive, 38-page website for Nsoroma Biotech, an African-led scientific technology company based in Accra, Ghana. Built for the organisation’s GitHub Pages repository, with a later move to `nsoroma.bio` in mind.

The public site uses static HTML, CSS and JavaScript suitable for GitHub Pages. The Firebase project **nsoromabiotech** is the selected backend for enquiries, meeting scheduling, interest registrations and email automation. Cloud Firestore stores all backend records; Firebase Functions and Cloud Scheduler process submissions, delivery and reminders. Gmail supplies the email transport, with its credential in Secret Manager. See [Firebase setup](functions/README.md).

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

Open `http://127.0.0.1:8766/` in your browser and keep the command running. Saved website changes refresh the page automatically. Run `npm ci` first, using Node 24.12+ and Java 21+. This command starts Firebase emulators with a demo project and simulated email, alongside the website. `npm run dev -- --port 8770` uses a different preview port. For a static-only preview, run `python3 tools/preview.py`; online submissions need the Firebase emulators or a configured production API.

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

## Firebase database, scheduling and email

The active backend source is [`functions/`](functions/README.md), configured for Firebase project **nsoromabiotech**. It replaces the Django/SQLite and Render deployment path. The old source and private local configuration remain available under `backend/` for reference; local development and CI no longer run Django.

- **Cloud Firestore:** enquiries, meeting requests and confirmations, subscribers, consent, email jobs and rate limits.
- **Firebase Functions:** validated form API, signed registration actions and transactional email generation.
- **Firestore triggers and Cloud Scheduler:** immediate delivery, retries and due meeting reminders.
- **Secret Manager:** Gmail App Password and registration signing secret, accessible only to the relevant Functions.

Meeting requests await operator confirmation. An authenticated operator command confirms, reschedules or cancels meetings and queues visitor notices. Confirmed meetings receive owner/visitor reminders 24 hours and 1 hour beforehand when those reminder times are still in the future. The website does not create video calls or Google Calendar events automatically.

**Firebase Functions are not deployed yet.** The default production Firestore database is provisioned in europe-west1 and its private rules are deployed. Project access and the saved SMTP credentials have been verified. The project remains on Spark without a linked billing account; Functions and scheduling require Blaze billing. Follow the [production setup steps](functions/README.md#production-setup) to link billing, store secrets and deploy. The deployment command verifies the API before enabling the public endpoint. Until connected, contact prepares an email in the visitor’s email app and registration shows the direct email address.

GitHub Pages continues hosting the public site. The Pages workflow only includes public assets; it excludes Functions, credentials, database files and development tools. A nonempty `NSOROMA_API_BASE_URL` Actions variable must point to this project’s Firebase Functions endpoint. No browser Firebase app registration or API key is required for the server API.

The readiness assessment and synthetic product previews remain in the browser. Assessment data reaches Firestore only when the visitor chooses to include it in a completed enquiry. There is no advertising tracker or analytics platform.

```bash
npm run backend:test
npm run check
npm run firebase:deploy
```

The first command runs Firestore integration tests without real recipients. Deployment requires the one-time Firebase setup described above. SMTP credentials never enter browser code.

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

Firebase migration checks cover field validation, time zones, CORS, idempotent transactions, private Firestore rules, consent links and renewal, retry leases, reminder rescheduling and cancellation. All 16 tests passed against the Firestore emulator. Chrome checks also exercised the real meeting and registration forms through the Functions emulator, verified Firestore records and four simulated email deliveries, and followed confirmation and removal links in the same browser tab. Both forms passed desktop and mobile overflow checks with no JavaScript errors. Production deployment and real email delivery still require project access and Blaze setup; no live migration is claimed.

The following layout checks describe the earlier website design validation:

All 37 pages passed the local link, asset, anchor, icon and ID checker. Chrome layout checks covered every page at 1440px and 390px, with no detected page-level horizontal overflow, broken loaded images or JavaScript errors. Interactive checks covered search, topic preselection, inventory filtering, workflow simulation, assessment submission and reset, the strategy maturity model, glossary empty states, training filtering and the mobile menu. Desktop and mobile screenshots were visually reviewed and dark-card contrast corrected.

## Visual asset system

The second design pass adds locally hosted laboratory photography, a consistent Amico illustration family from Storyset, editorial image covers, sector-specific artwork and live brand-application compositions. Image provenance, source links and modification notes are in `assets/data/asset-credits.json` and `/credits.html`. Required Storyset attribution is included in the shared footer and alongside illustration features. Third-party website imagery is excluded from the logo ZIP.

The identity kit now also includes a secondary horizontal lockup without the tagline and genuine black and white single-colour versions, with transparent 4096px PNG exports. The GenoFlow preview reveals a synthetic report after the simulated workflow and downloads a JSON run record; it performs no biological analysis.

Final visual-pass verification: 74 Chrome layout checks passed across all 37 pages at desktop and mobile widths. The synthetic GenoFlow report reveal and JSON download were exercised successfully. The downloadable logo pack contains 27 files, including both the supplied identity colours and the scientific-flow extension as JSON. New 4K PNG variants were checked for 4096px width and alpha transparency.
