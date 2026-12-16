# Firebase Spark forms

The active website backend uses Firebase **Spark** in project **nsoromabiotech** (project number **3171320506**). GitHub Pages serves the site. Anonymous Authentication identifies the submitting browser; Cloud Firestore stores requests under that visitor's UID. The default database is in **europe-west1**.

This setup collects enquiries, proposed meeting times and interest registrations for manual review. It does not send receipts, welcome emails, owner notifications or reminders. Operators reply and arrange meetings manually through Gmail. No Functions, Scheduler, Extensions, SMTP credentials or billing account are needed. The older server implementations in `functions/` and `backend/` are inactive reference code.

## Local development

Use Node **24.12+** and Java **21+** with the pinned Firebase CLI:

```bash
npm ci
npm run dev
```

Open `http://127.0.0.1:8766/`. The emulator UI is at `http://127.0.0.1:4000/`. Authentication uses port 9099 and Firestore uses port 8080. `npm run dev -- --port 8770` changes the website port. Development always uses **demo-nsoromabiotech**, a project that cannot access production services. Emulator records are discarded on shutdown. No email is sent.

The browser SDK is bundled locally into `assets/js/firebase-spark.js`; website visitors do not load Firebase scripts from a CDN. The development server rebuilds the bundle when its source changes. A static-only preview using `python3 tools/preview.py` still needs the emulators for form submissions on localhost.

```bash
npm run backend:test
npm run build:firebase
npm run sync
npm run check
```

Tests cover validation, time zones, anonymous sign-in, saving and retrying both forms, access isolation, atomic submission limits and blocked legacy collections. They require the demo Authentication and Firestore emulators and do not contact production. Run `npm run build:firebase` and `npm run sync` after editing Firebase or shared browser code before publishing.

## Production deployment

The public web app configuration in `assets/js/config.js` belongs to app `1:3171320506:web:022627c5c0b18c50727883`. Its API key identifies the web app; Authentication and Firestore rules control data access. Never add passwords, administrator credentials, tokens or SMTP settings to this public file.

1. Sign in with a Firebase account authorized to manage **nsoromabiotech**:

   ```bash
   npx firebase login
   ```

2. Keep the existing Spark plan and default Firestore database. Run the tests above, then:

   ```bash
   npm run firebase:deploy
   ```

   The command verifies that billing is disabled before deployment. It builds the browser client and deploys only **Authentication and Firestore**. It enables anonymous sign-in, adds `nsoromabiotech.github.io` to authorized domains if needed, checks billing again and refreshes page asset hashes. If it cannot verify billing or billing is already enabled, it stops. It never links a billing account or deploys the archived Functions.

3. Publish the tested website through the existing GitHub Pages workflow. CI builds the browser client, refreshes page assets, tests the demo backend and validates the public configuration. The previous `NSOROMA_API_BASE_URL` Actions variable is unused.
4. Verify an authorized test enquiry and registration on the deployed website and inspect their records in the Firebase console. Remove test personal information through project operator access. An emulator test does not establish production readiness.

Deployment requires network access and a valid Firebase login. If deployment fails, the public configuration alone does not establish that the forms work. Confirm both Authentication and Firestore deployment before publishing.

## Records and manual review

| Path | Contents |
| --- | --- |
| `websiteSubmissions/{uid}/enquiries/{uuid}` | Contact details, selected topics, project description, consent, request type, optional preferred time, creation time and `received` status |
| `websiteSubmissions/{uid}/interests/{uuid}` | Name, email, selected topics, consent, creation time and `unverified` status |
| `formLimits/{uid}/forms/{form}` | Last successful submission time and UUID for that form |

Parent UID documents need not exist: expand their subcollections in the [Firestore console](https://console.firebase.google.com/project/nsoromabiotech/firestore). Use a collection group query for `enquiries` or `interests` in the console to review submissions across visitors. These queries require project operator permissions; browsers cannot list records. Keep operator access restricted.

Review the console regularly because no email notification is generated. Confirm meeting availability and send the meeting details manually; no calendar event or video link is created. Interest records are **unverified**: storing consent does not verify ownership of an email address. Establish contact and verify the address manually before adding it to an updates list. Process changes and removal requests through `justiceoheneamofa@gmail.com`, verifying the requester as appropriate. An authorized operator can delete matching submission documents in the console; deleting a parent document does not delete its subcollections.

## Access and limits

The rules allow an authenticated visitor to create only a bounded, valid record under their own UID and retrieve that exact record for retry detection. Browser listing, editing, deletion and access to other visitors' records are denied. Legacy server collections and `mail` jobs remain closed. Administrative project access bypasses browser rules.

Each form requires an atomic two-document write: a new submission and its matching limit record, with server timestamps. Rules enforce at least one minute between submissions of the same type for a UID. Retrying the same UUID with identical normalized data returns the original success; changing the data requires a new UUID.

The browser stores its anonymous sign-in in local storage, with an in-memory fallback. A visitor can clear storage or create another anonymous identity, so this per-UID limit is not comprehensive spam protection. Anonymous sign-up and Firestore free quotas also apply. When limits are reached, forms show an error with the direct email address. Monitor [Firebase usage](https://console.firebase.google.com/project/nsoromabiotech/usage/details). This deployment deliberately stays on Spark; an eventual plan change needs a separate decision.
