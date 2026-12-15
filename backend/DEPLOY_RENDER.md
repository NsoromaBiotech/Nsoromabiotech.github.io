> Historical instructions only. The active backend is Firebase; see [Firebase setup](../functions/README.md). The Render blueprint has been removed.

# Render deployment for Nsoroma mail

The repository's `render.yaml` is ready for a single Render web service. It runs the Django API and delivery worker together, with a 1 GB persistent disk for SQLite records and the durable email outbox. The public website stays on GitHub Pages.

Estimated base cost, checked 14 December 2026: **US$7.25/month** on a free Hobby workspace ($7 for `0.5c-512mb` compute and $0.25 for the 1 GB disk), before taxes and usage overages. Render's free compute blocks Gmail SMTP ports. [Pricing](https://render.com/pricing), [SMTP restrictions](https://render.com/articles/can-i-send-email-over-smtp-from-render).

No Render resource has been created yet. Connecting a hosting account and authorizing the paid service are required before deployment.

Validation: the Blueprint matches Render's official JSON schema. All 25 backend tests passed. `backend/.venv/bin/python tools/check-deployment.py` verified production startup, background email delivery, persistence across restarts and worker-failure recovery with a temporary database and a non-delivery email backend.

## Deploy

1. Connect Render so the service can be provisioned in the owner's account. The repository is `NsoromaBiotech/Nsoromabiotech.github.io`, branch `main`, Blueprint path `render.yaml`.
2. Review the single paid service and disk before creation. Region: Frankfurt. There is no additional paid worker or managed database in this profile.
3. Set `FLUX_EMAIL_PASSWORD` privately from the existing ignored local configuration. Render generates a separate production Django secret. Never copy the full local `.env` into Render: its development settings are unsuitable for production.
4. Deploy and wait for `/api/health/` to pass. Startup applies migrations after the persistent disk mounts; build-time commands never migrate the database.
5. Verify SMTP from the hosted service with `python manage.py check_mail --send-test`. This sends one setup message to the owner.
6. Set the confirmed HTTPS origin in `assets/js/config.js`, run `node tools/sync.mjs`, and push. The Pages build preserves this public setting. Alternatively, the repository Actions variable `NSOROMA_API_BASE_URL` can override it.
7. Test one enquiry and one interest registration using the owner's email, check the owner/visitor messages, confirm the registration link, and verify the admin outbox. Do not use an unrelated person's address for testing.

The host name comes from Render's `RENDER_EXTERNAL_HOSTNAME`. Allowed browser origins remain restricted to `https://nsoromabiotech.github.io`. Add future custom domains explicitly. The process runner terminates both API and worker if either fails so Render can restart the complete service. The mail worker finishes its current delivery batch when it receives a shutdown signal, subject to the service shutdown deadline.

## Initial scale and operations

This profile is for low-volume marketing enquiries and interest registrations. A persistent disk permits one instance only, with a brief interruption during deployment. The database survives restarts and deploys; it does not survive deleting the service/disk. [Disk behavior](https://render.com/docs/disks).

Keep administrator access private: run `python manage.py createsuperuser` in the service shell. Review failed deliveries in admin. Keep consistent SQLite backups using Python's `sqlite3.Connection.backup()` or another SQLite-aware backup tool, and export backups to private storage. Render disk snapshots alone are not a substitute for database-aware backups.

As traffic grows, migrate to PostgreSQL and run the existing mail worker as its own service. The API and email formats do not need to change.
