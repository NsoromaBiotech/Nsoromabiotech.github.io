# Nsoroma Biotech mail backend

This Django service handles website enquiries, quotes, discovery chats, meeting requests and interest registrations. It sends branded HTML and plain-text mail through Gmail SMTP. Interest registration is a mailing-list registration, not a password-protected product account.

GitHub stores the source code. GitHub Pages serves only the public HTML/CSS/JavaScript and cannot run this backend. Run Django on a separate server that permits outbound SMTP on port 465. Render's free web services block ports 465 and 587; do not choose that tier for this configuration. [GitHub Pages hosting model](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), [Render limitations](https://render.com/docs/free#other-limitations).

## Local setup

Python 3.10 or newer is required. From the repository root:

```bash
python3.13 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.lock.txt
backend/.venv/bin/python tools/configure-mail.py
backend/.venv/bin/python backend/manage.py migrate
backend/.venv/bin/python backend/manage.py collectstatic --noinput
npm run dev
```

The configuration command asks for the Gmail App Password with terminal echo disabled, then writes an ignored `backend/.env` with owner-only permissions. It never writes the credential into JavaScript, tracked files or command-line arguments. Run it only once; update an existing configuration privately. The `.env.example` contains names and non-secret examples, never a working password.

The preview runs at `http://127.0.0.1:8766`, proxies `/api/` to Django on port 8767, and starts a background mail worker. Saved website changes refresh the preview automatically. Restart `npm run dev` after backend code/configuration changes. The preview blocks backend files, hidden files and development tools, including encoded paths. Admin is separately available at `http://127.0.0.1:8767/admin/`.

With `NSOROMA_DEBUG=true` and no credentials, development defaults to Django's console backend. Those development emails are printed locally, including confirmation links. With credentials, or in production, automatic backend selection uses SMTP. An explicit `FLUX_EMAIL_BACKEND` takes precedence. Production is the default outside the local development runner; it requires a secret key and SMTP credentials rather than silently enabling debug output.

## Gmail configuration

The supplied `FLUX_EMAIL_*` names are supported:

```dotenv
FLUX_EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
FLUX_EMAIL_HOST=smtp.gmail.com
FLUX_EMAIL_PORT=465
FLUX_EMAIL_SSL=true
FLUX_EMAIL_TLS=false
FLUX_EMAIL_USER=justiceoheneamofa@gmail.com
FLUX_EMAIL_PASSWORD=
FLUX_FROM_EMAIL=justiceoheneamofa@gmail.com
NSOROMA_NOTIFY_EMAIL=justiceoheneamofa@gmail.com
```

Set the password privately. It must be a Google App Password. The sender header is formatted as **Nsoroma Biotech**, with the Gmail address as the actual sender. The owner's enquiry notifications use the visitor's validated address as Reply-To. Welcome and receipt messages contain fixed company copy; they do not relay arbitrary user text to other visitors. No attachment uploads are accepted, so a ClamAV service is not required here.

Verify the connection and optionally send one setup message to the configured owner:

```bash
backend/.venv/bin/python backend/manage.py check_mail
backend/.venv/bin/python backend/manage.py check_mail --send-test
```

These commands print connection/delivery results without the credential. SMTP acceptance confirms that Gmail accepted a message; it does not guarantee inbox placement. [Django mail documentation](https://docs.djangoproject.com/en/5.2/topics/email/), [Google App Password help](https://support.google.com/accounts/answer/185833).

## Delivery and records

Enquiries are saved before email delivery. Each creates an owner notification and a visitor receipt with a reference. Meeting acknowledgements explicitly state that availability still needs confirmation.

Interest registrations create a welcome email and an owner notification. The welcome email includes a signed email-confirmation link and a removal link. Confirmation/removal require an explicit button click, so opening or previewing an email link does not change the registration automatically. Duplicate registrations do not keep sending welcome messages; resubscribing after removal creates a new consent cycle and invalidates the previous links. Only confirmed registrations should be used for subsequent updates.

Email jobs are stored in an outbox. Temporary failures are retried with backoff; exhausted jobs remain visible as needing attention in admin. A stable Message-ID is reused for retries. Delivery is not guaranteed exactly once if a connection is lost after Gmail accepts the message but before the acceptance is recorded.

Run one persistent mail worker alongside the web process:

```bash
python manage.py deliver_mail --loop --interval 10
```

Or run `python manage.py deliver_mail` from a scheduler once a minute. Keep `NSOROMA_MAIL_INLINE_DELIVERY=false` when using the worker. Inline delivery can be enabled for a small installation but still needs a worker/scheduler to retry failures. Monitoring the outbox is the operator's responsibility.

For administrator access, run `python manage.py createsuperuser` privately. Admin can review requests, mark them handled, review/remove registrations, and requeue failed messages. Never publish the database, `.env`, venv, logs or admin credentials in the Pages artifact.

## API and frontend connection

| Endpoint | Behaviour |
| --- | --- |
| `GET /api/health/` | Service readiness without private configuration |
| `POST /api/enquiries/` | Validate/save an enquiry and queue owner/receipt emails |
| `POST /api/interests/` | Register interest and queue welcome/owner emails |
| `POST /api/interests/confirm/` | Confirm a signed registration link |
| `POST /api/interests/unsubscribe/` | Remove a registration from updates |

Public writes require JSON, an allowed Origin, consent where applicable, and validated fields. Enquiries also require an `Idempotency-Key` UUID, so a network retry does not create duplicate requests. Honeypot fields and per-IP/per-email hourly limits reduce automated abuse. The public API does not use administrator session cookies. The administrator area retains normal Django CSRF protection and authentication.

After deploying the backend, set the repository Actions variable **NSOROMA_API_BASE_URL** to its HTTPS origin, for example `https://api.your-domain.example`. A Pages build writes only that public endpoint into `assets/js/config.js`. Never place SMTP settings in GitHub Pages JavaScript or build output. The same public configuration file can be edited for another static host.

Until that endpoint is configured, the public enquiry form prepares a message in the visitor's email app instead of claiming an online submission. Online interest registration remains unavailable with a direct-email contact shown. Localhost uses the development proxy automatically.

## Server deployment

For the prepared single-server Render configuration, see [Render deployment](DEPLOY_RENDER.md). It keeps the API and worker together with a persistent SQLite disk for the initial low-volume installation.

1. Install `requirements.lock.txt` or build the provided Dockerfile from this `backend/` directory.
2. Set the private environment variables from `.env.example`. Use a strong, unique `NSOROMA_SECRET_KEY`, `NSOROMA_DEBUG=false`, the real backend hostname, the public site URL and exact allowed browser origins.
3. Configure persistent storage: set `DATABASE_URL` to a PostgreSQL URL, or mount persistent storage at `/app/data` if using the container's SQLite default. Ephemeral container storage loses registrations and queued mail.
4. Run `python manage.py migrate` and `python manage.py collectstatic --noinput`.
5. Run the Gunicorn web process and a separate `deliver_mail` worker from the same code and database. The Docker web command listens on port 8000.
6. Put the web process behind HTTPS. Set `NSOROMA_TRUST_PROXY=true` only behind a proxy that sets the HTTPS header and appends/replaces the client IP in `X-Forwarded-For`. The rightmost IP is used; `X-Real-IP` is ignored. Supply the backend's origin through `NSOROMA_CSRF_TRUSTED_ORIGINS` for admin. Avoid exposing the development server publicly.
7. Verify SMTP from that host, set the frontend's public backend URL, and test an enquiry and interest registration before relying on live delivery.

Backend source can remain in this GitHub repository, but it still needs that separate runtime. No production backend host has been provisioned by this implementation.

## Checks

```bash
python manage.py check
python manage.py test mailing
```

The automated suite uses an in-memory mail backend and never contacts real recipients. It covers enquiry delivery, meeting validation, consent, duplicate retries, mail failures/retries, registration links, removal/resubscription, origin checks, throttling and escaping. The CI job also uses this non-delivery backend and requires no SMTP secret.
