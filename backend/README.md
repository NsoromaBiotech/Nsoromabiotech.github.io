# Previous Django backend (retired)

The active backend is now **Firebase** in [`functions/`](../functions/README.md), targeting project **nsoromabiotech**. Development, automated checks and deployment use Firebase, Cloud Firestore and Cloud Functions. There is no active Django or Render deployment configuration.

This directory is retained as historical source and to preserve ignored local configuration and database files. Do not run the old worker alongside Firebase. Existing SMTP credentials remain private in ignored `backend/.env`; enter the Gmail App Password into Firebase Secret Manager during setup.

The local database was checked on 15 December 2026: it contained no enquiries and no subscribers, so there were no visitor records to migrate. One historical setup email record remains untouched locally. If a separate Django installation has production records, migrate those privately before switching that installation. Its signed registration links use a different format and require separate migration handling.
