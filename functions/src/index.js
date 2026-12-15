import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { onRequest } from "firebase-functions/v2/https";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { defineSecret } from "firebase-functions/params";
import { setGlobalOptions } from "firebase-functions/v2";
import { configuration, REGION } from "./config.js";
import { createApp } from "./app.js";
import { createMailer, deliverMail, sweepMail } from "./worker.js";

initializeApp();
const db = getFirestore();
const tokenSecret = defineSecret("TOKEN_SECRET"), smtpPassword = defineSecret("SMTP_PASSWORD");
setGlobalOptions({ region: REGION, maxInstances: 3, memory: "256MiB", timeoutSeconds: 120 });

// Initialize configuration inside invocations so bound secrets are available.
let app;
export const api = onRequest({ secrets: [tokenSecret], invoker: "public", timeoutSeconds: 60 }, (req, res) => {
  app ||= createApp(db, configuration());
  return app(req, res);
});

export const sendQueuedEmail = onDocumentCreated({ document: "mail/{mailId}", secrets: [smtpPassword], retry: true }, async event => {
  if (!event.data) return;
  const config = configuration();
  await deliverMail(db, event.data.ref, config, createMailer(config));
});

export const processScheduledEmail = onSchedule({ schedule: "every 1 minutes", timeZone: "Africa/Accra", secrets: [smtpPassword], maxInstances: 1 }, async () => {
  const config = configuration();
  await sweepMail(db, config, createMailer(config));
});
