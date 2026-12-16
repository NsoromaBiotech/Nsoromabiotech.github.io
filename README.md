# Nsoroma Biotech

**Scientific Intelligence. Digital Innovation.**

A responsive, 38-page website for Nsoroma Biotech, an African-led scientific technology company based in Accra, Ghana. Built for the organisation’s GitHub Pages repository, with a later move to `nsoroma.bio` in mind.

The public site uses static HTML, CSS and JavaScript suitable for GitHub Pages. The Firebase project **nsoromabiotech** supplies anonymous Authentication and Cloud Firestore on the **Spark** plan for enquiries, proposed meeting times and interest registrations. Submissions are reviewed and answered manually; automatic email and reminders are unavailable. See [Firebase Spark setup](firebase/README.md).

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

Open `http://127.0.0.1:8766/` in your browser and keep the command running. Saved website changes refresh the page automatically. Run `npm ci` first, using Node 24.12+ and Java 21+. This command builds and watches the Firebase browser client, starts Authentication and Firestore emulators with a demo project, and serves the website. `npm run dev -- --port 8770` uses a different preview port. For a static-only preview, run `python3 tools/preview.py`; online submissions on localhost need the Firebase emulators.

The preview server injects its refresh script only into local responses. GitHub Pages receives the original static files. Use the server rather than opening HTML files directly: the organisation site uses root-relative paths such as `/assets/...`.

## Edit and validate

```bash
npm run build:firebase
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
- Online quote/chat/meeting requests saved for manual review and email follow-up.
- Interest registrations saved with consent and selected topics; updates and removals are handled by email.
- Interactive inventory concept, simulated genomics workflow and Academy curriculum tabs.
- Project interests preselected through `?topic=hpc-cloud,training-support`.
- SVG and high-resolution PNG logo downloads, full brand-kit ZIP and copyable palette values.
- Reduced-motion support, focus styles, skip links, responsive layouts and print styles.

## Firebase Spark database and forms

The active backend source is [`firebase/`](firebase/README.md), configured for Firebase project **nsoromabiotech**. The previous Functions and Django/Render implementations remain under `functions/` and `backend/` as inactive reference code. Local development, tests and deployment use only Authentication and Firestore.

- **Anonymous Authentication:** identifies the submitting browser, retaining the sign-in in local storage with an in-memory fallback.
- **Cloud Firestore:** stores enquiries, preferred meeting times, interest registrations, consent and per-form submission limits.
- **Security rules:** validate bounded records, enforce atomic per-UID limits and prevent browser listing, editing, deletion or access to another visitor's records.
- **Manual operations:** review submissions in the Firebase console, reply through Gmail, agree meetings and handle registration changes or removals.

There are no automatic receipts, welcome emails, owner notifications, reminders, calendar events or video calls. Registrations remain unverified until an operator verifies the email address. Review the console regularly because submissions do not generate notifications.

The default production Firestore database is in **europe-west1**. The checked-in public web configuration identifies this project's Firebase app; it does not grant administrator access. Deployment verifies that billing is disabled and deploys only Authentication and Firestore. It does not link billing, deploy Functions, enable Scheduler or use SMTP credentials. See the [production setup](firebase/README.md#production-deployment) for deployment and verification. Local checks alone do not establish production readiness.

Production Authentication, Firestore rules and indexes were deployed successfully on **16 December 2026**. Anonymous sign-in is enabled and `nsoromabiotech.github.io` is authorized. Billing was verified disabled before and after deployment.

GitHub Pages continues hosting the public site. Its workflow builds the Firebase client, refreshes asset hashes, runs demo-project tests and publishes only public files. The former `NSOROMA_API_BASE_URL` variable is unused. Development tools, server implementations and private credentials are excluded from the deployment artifact.

The readiness assessment and synthetic product previews remain in the browser. Assessment data reaches Firestore only when the visitor chooses to include it in a completed enquiry. There is no advertising tracker or analytics platform.

```bash
npm run backend:test
npm run build:firebase
npm run sync
npm run check
npm run firebase:deploy
```

Tests run only against demo emulators. Spark quotas and anonymous sign-up limits apply; the per-UID submission limit does not prevent a visitor from creating a new anonymous identity. The forms retain a direct email fallback when submissions cannot be confirmed.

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

The Spark migration passes 18 tests against the Authentication and Firestore emulators. Coverage includes real anonymous sign-in, both form types, retry detection, altered retries, per-UID submission limits, field validation, time-zone conversion, daylight-saving gaps, private reads and blocked listing, editing, deletion and legacy collections. These tests use only the demo project and send no email. Chrome checks also saved a desktop meeting request and a mobile interest registration, verified their demo Firestore records, checked the repeat-submission error and legacy registration links, and preserved the browser time zone after resetting the form. Both form pages passed desktop and mobile overflow checks with no JavaScript errors or production Firebase requests. Emulator and local browser success do not verify the live service; production deployment remains a separate step.

The following layout checks describe the earlier website design validation:

All 37 pages passed the local link, asset, anchor, icon and ID checker. Chrome layout checks covered every page at 1440px and 390px, with no detected page-level horizontal overflow, broken loaded images or JavaScript errors. Interactive checks covered search, topic preselection, inventory filtering, workflow simulation, assessment submission and reset, the strategy maturity model, glossary empty states, training filtering and the mobile menu. Desktop and mobile screenshots were visually reviewed and dark-card contrast corrected.

## Visual asset system

The second design pass adds locally hosted laboratory photography, a consistent Amico illustration family from Storyset, editorial image covers, sector-specific artwork and live brand-application compositions. Image provenance, source links and modification notes are in `assets/data/asset-credits.json` and `/credits.html`. Required Storyset attribution is included in the shared footer and alongside illustration features. Third-party website imagery is excluded from the logo ZIP.

The identity kit now also includes a secondary horizontal lockup without the tagline and genuine black and white single-colour versions, with transparent 4096px PNG exports. The GenoFlow preview reveals a synthetic report after the simulated workflow and downloads a JSON run record; it performs no biological analysis.

Final visual-pass verification: 74 Chrome layout checks passed across all 37 pages at desktop and mobile widths. The synthetic GenoFlow report reveal and JSON download were exercised successfully. The downloadable logo pack contains 27 files, including both the supplied identity colours and the scientific-flow extension as JSON. New 4K PNG variants were checked for 4096px width and alpha transparency.
