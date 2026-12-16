# Nsoroma Biotech Firebase backend

> **Inactive reference implementation.** The active website uses [Firebase Spark forms](../firebase/README.md). The root deployment command deploys only Authentication and Firestore; it does not deploy this Functions code. The instructions below describe the earlier, uncompleted server design and are not the current deployment procedure. Automated email and reminders are unavailable in the active Spark setup.

Project: **nsoromabiotech** (project number **3171320506**). Functions run on Node 24 in **europe-west1**. GitHub Pages continues serving the website.

Cloud Firestore is the sole active database. Firebase Functions handle form validation, consent, idempotency, registration links and queued email. A Firestore trigger sends new email jobs; a Firebase scheduled function processes due reminders and retries every minute. Gmail remains the mail transport because Firebase does not provide a general-purpose SMTP mailbox. The Gmail App Password lives in Google Secret Manager.

## Production setup

The default production Cloud Firestore database was created in **europe-west1** on 15 December 2026, and the private database rules were deployed successfully. Project access and the existing SMTP credentials have been verified; the SMTP check did not send a message. **Functions are not deployed yet:** the project is still on Spark and has no linked billing account. Server-only HTTPS Functions do not require registering a browser app or exposing an API key. Functions and scheduled work require the [Blaze plan](https://firebase.google.com/docs/functions/faq-and-troubleshooting); [scheduled functions use Cloud Scheduler](https://firebase.google.com/docs/functions/schedule-functions). Add a billing account in the Firebase console before deployment. Instance limits in the code reduce concurrency; they are not a total spending cap.

1. Install Node **24.12+** and Java **21+**. Run `npm ci` from the repository root.
2. In the [Firebase billing console](https://console.firebase.google.com/project/nsoromabiotech/usage/details), enable Blaze. The **default Cloud Firestore database**, Standard edition / Native mode, already exists in **europe-west1** with private rules; keep that database.
3. Sign in locally and set the two secrets:

   ```bash
   npx firebase login
   npx firebase functions:secrets:set SMTP_PASSWORD --project nsoromabiotech
   npx firebase functions:secrets:set TOKEN_SECRET --project nsoromabiotech
   ```

   Enter the existing Gmail App Password at the hidden SMTP prompt. For `TOKEN_SECRET`, enter a long random value from your password manager. Keep it stable: changing it invalidates registration links. Never put passwords, service account keys or tokens into frontend files, GitHub variables, shell arguments or committed files. See [Firebase secrets configuration](https://firebase.google.com/docs/functions/config-env#secret-manager).

4. Defaults use `justiceoheneamofa@gmail.com` for sender and owner, `smtp.gmail.com:465` for mail, and `https://nsoromabiotech.github.io` for the public site. To change non-secret settings, copy `.env.example` to ignored `functions/.env.nsoromabiotech` and edit it.
5. Run:

   ```bash
   npm run backend:test
   npm run firebase:deploy
   ```

   Deployment applies Firestore rules/indexes and the three Functions. It verifies the HTTPS API, then updates `assets/js/config.js` and refreshes page asset hashes. Failed deployment/health verification leaves the public endpoint unchanged. Initial deployment may prompt to enable required Google APIs or set an artifact cleanup policy.
6. Publish the website changes through GitHub Pages. Remove any previous `NSOROMA_API_BASE_URL` repository Actions variable, or set it to `https://europe-west1-nsoromabiotech.cloudfunctions.net/api`. A nonempty variable overrides the checked-in endpoint. The Pages build rejects non-Firebase API endpoints.
7. Test a real enquiry and interest registration in production, check both inboxes, and follow the explicit confirmation/removal buttons. Emulator success does not verify production Gmail acceptance or inbox delivery.

## Local development and checks

```bash
npm ci
npm run dev
```

Website: `http://127.0.0.1:8766`; emulator console: `http://127.0.0.1:4000`. `npm run dev -- --port 8770` changes the website port. Java is required for Firestore. The first emulator run downloads its runtime. Development always uses **demo-nsoromabiotech**, never the production database. It creates an ignored `.secret.local` with dummy values if needed. Email is simulated, with jobs visible under `mail` in the emulator console. Local data is discarded when emulators stop. The Cloud Scheduler emulator does not run a timer automatically; tests invoke the same sweep implementation directly.

`npm run backend:test` starts a Firestore emulator and runs integration tests, including private database rules, transactional writes and mail worker recovery. It cannot run against production. `npm run check` checks website links; `npm run sync` refreshes shared content, asset hashes, search and sitemap.

## Meeting scheduling

Visitors propose a date, time and IANA time zone. The API converts it to an absolute Firestore timestamp and records the request as `requested`. An operator agrees availability and creates a meeting URL externally, then confirms it using the authenticated operator command. This workflow does not create Google Calendar events, video calls or an automatic availability calendar.

For production operator commands, authenticate using Google application default credentials with project Firestore permissions (for example `gcloud auth application-default login` on your own machine). Firebase CLI login alone does not configure Admin SDK credentials. An IAM-authorized Cloud Shell is another option. No administrator endpoint is exposed to visitors.

```bash
npm run firebase:meeting -- ENQUIRY_UUID confirm --start 2027-01-15T14:00:00Z --url https://meet.google.com/your-meeting --duration 30
npm run firebase:meeting -- ENQUIRY_UUID cancel
```

Use a future ISO timestamp with `Z` or an explicit offset. Repeating the same confirmation does not duplicate mail. Confirming a new time reschedules the meeting. Confirmation queues a visitor notice and reminders to both visitor and owner 24 hours and 1 hour beforehand, when those reminder times are still in the future. Cancelled/rescheduled versions are checked before delivery so stale jobs are discarded. Cancelling a confirmed meeting also queues a visitor notice. Local operator commands can target the running emulators with `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`.

## Collections and operations

| Collection | Records |
| --- | --- |
| `enquiries` | Project details, consent, proposed/confirmed meeting times and status |
| `subscribers` | Interests, consent cycle, pending/confirmed/unsubscribed state |
| `mail` | Server-generated HTML/text mail, due time, lease, attempt count and delivery state |
| `rateLimits` | Hourly keyed request counters with automatic expiry |

All direct browser reads/writes are denied by Firestore rules. IAM-authorized server code bypasses those rules. Review requests and delivery in the Firebase console with restricted project access. Do not grant public access to any collection or allow visitors to compose `mail` documents.

The worker uses transactional leases, stable Message-IDs and exponential retry (up to six attempts). Expired leases recover on the next sweep. For a job in `failed`, inspect and fix delivery first; an authorized operator can reset `status` to `pending`, `attempts` to `0`, `nextAttemptAt` to the current timestamp, and `lease`/`lockedUntil` to null in the console. The scheduler will retry it. Records are saved before sending. SMTP can deliver twice if acceptance succeeds but the process stops before recording success. Due jobs are processed in batches of 20, so a large backlog can delay delivery.

Only confirmed subscribers may receive future updates. Confirmation links expire after seven days; registering again after expiry sends a fresh welcome email and replaces the old links. Removal links remain usable for that consent cycle. Removing and re-registering rotates the cycle and invalidates old links. No general newsletter campaign or password-based product account is provisioned by this website.

| Endpoint (after the Function base URL) | Purpose |
| --- | --- |
| `GET /api/health/` | Public configuration-free health response |
| `POST /api/enquiries/` | Transactional enquiry/meeting request and mail jobs |
| `POST /api/interests/confirm/` | Explicit signed confirmation action |
| `POST /api/interests/unsubscribe/` | Explicit signed removal action |
| `POST /api/interests/` | Registration and welcome email |

Public writes require an allowed Origin, JSON, validated fields, consent and hourly limits. Enquiries also require a UUID `Idempotency-Key`. SMTP credentials are bound only to email Functions; the signing secret is bound only to the API. Public forms remain in direct-email mode until a deployed API is configured. Assessments and synthetic product previews remain browser-only until a visitor chooses to submit information.
