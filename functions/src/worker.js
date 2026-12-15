import { randomUUID } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import nodemailer from "nodemailer";

export function createMailer(config) {
  if (config.emulator) return nodemailer.createTransport({ jsonTransport: true });
  if (!config.smtpPassword) throw new Error("SMTP_PASSWORD is required.");
  return nodemailer.createTransport({ host: config.smtpHost, port: config.smtpPort, secure: config.smtpPort === 465,
    requireTLS: config.smtpPort !== 465, auth: { user: config.smtpUser, pass: config.smtpPassword },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 25000 });
}

export async function deliverMail(db, ref, config, mailer, clock = () => new Date()) {
  const now = clock(), lease = randomUUID();
  const job = await db.runTransaction(async tx => {
    const snapshot = await tx.get(ref), value = snapshot.data();
    if (!value || value.status !== "pending" || value.nextAttemptAt.toMillis() > now.getTime() || value.lockedUntil?.toMillis() > now.getTime()) return null;
    if (value.guard) {
      const source = (await tx.get(db.collection(value.guard.collection).doc(value.guard.id))).data();
      const invalid = !source || (value.guard.nonce && (source.nonce !== value.guard.nonce || source.status === "unsubscribed")) || (value.guard.version && (source.meetingVersion !== value.guard.version || source.meetingStatus !== value.guard.status || (value.guard.status === "confirmed" && source.scheduledAt.toMillis() <= now.getTime())));
      if (invalid) { tx.update(ref, { status: "cancelled", lockedUntil: null, lease: null }); return null; }
    }
    if (value.attempts >= config.maxAttempts) { tx.update(ref, { status: "failed", lockedUntil: null, lease: null }); return null; }
    const lockedUntil = Timestamp.fromMillis(now.getTime() + 120000);
    tx.update(ref, { attempts: value.attempts + 1, lease, lockedUntil, nextAttemptAt: lockedUntil });
    return { ...value, attempts: value.attempts + 1 };
  });
  if (!job) return false;
  let failure;
  try {
    await mailer.sendMail({ from: { name: "Nsoroma Biotech", address: config.fromEmail }, to: job.recipient,
      replyTo: job.replyTo || config.notifyEmail, subject: job.subject, text: job.text, html: job.html,
      messageId: `<nsoroma-${ref.id}@nsoromabiotech.firebaseapp.com>` });
  } catch (error) {
    // Log only a sanitized class/code; SMTP errors can contain addresses or credentials.
    failure = `${String(error.name || "MailError").replace(/[^a-zA-Z]/g, "").slice(0, 40)}${Number.isInteger(error.responseCode) ? ` (${error.responseCode})` : ""}`;
  }
  await db.runTransaction(async tx => {
    const snapshot = await tx.get(ref);
    if (snapshot.data()?.lease !== lease) return;
    tx.update(ref, failure ? { status: job.attempts >= config.maxAttempts ? "failed" : "pending", lastError: failure,
      lockedUntil: null, lease: null, nextAttemptAt: Timestamp.fromMillis(clock().getTime() + Math.min(3600000, 30000 * 2 ** (job.attempts - 1))) } :
    { status: "sent", sentAt: Timestamp.fromDate(clock()), lockedUntil: null, lease: null, lastError: "" });
  });
  return !failure;
}

export async function sweepMail(db, config, mailer, clock = () => new Date()) {
  const jobs = await db.collection("mail").where("status", "==", "pending").where("nextAttemptAt", "<=", Timestamp.fromDate(clock())).orderBy("nextAttemptAt").limit(20).get();
  let sent = 0;
  for (let offset = 0; offset < jobs.docs.length; offset += 5) {
    const results = await Promise.all(jobs.docs.slice(offset, offset + 5).map(job => deliverMail(db, job.ref, config, mailer, clock)));
    sent += results.filter(Boolean).length;
  }
  return sent;
}
