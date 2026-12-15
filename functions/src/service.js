import { createHmac, randomUUID } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { ApiError, UUID, validate } from "./validation.js";
import { digest, verifyToken } from "./tokens.js";
import { enquiryEmails, welcomeEmails, meetingEmails } from "./emails.js";

export function queueEmails(tx, db, messages, now) {
  for (const { key, sendAt, ...message } of messages) {
    tx.create(db.collection("mail").doc(digest(key)), {
      ...message, eventKey: key, status: "pending", attempts: 0,
      createdAt: Timestamp.fromDate(now), nextAttemptAt: Timestamp.fromDate(sendAt || now),
      lockedUntil: null, lease: null, sentAt: null, lastError: "",
    });
  }
}

// Read counters first; callers must do all their reads before any writes.
async function rateLimit(tx, db, config, email, category, ip, now) {
  if (!config.tokenSecret) throw new Error("TOKEN_SECRET is required.");
  const hour = Math.floor(now.getTime() / 3600000);
  const identities = [["ip", ip || "unknown", config.ipLimit], ["email", email, config.emailLimit]];
  const refs = identities.map(([kind, identity]) => db.collection("rateLimits").doc(createHmac("sha256", config.tokenSecret).update(`${category}:${kind}:${identity}:${hour}`).digest("hex")));
  const snapshots = await tx.getAll(...refs);
  if (snapshots.some((snapshot, i) => (snapshot.data()?.count || 0) >= identities[i][2])) throw new ApiError(429, "You have sent several requests recently. Please try again later or email us directly.");
  return () => snapshots.forEach((snapshot, i) => tx.set(refs[i], { count: (snapshot.data()?.count || 0) + 1, expiresAt: Timestamp.fromMillis((hour + 2) * 3600000) }));
}

export function createService(db, config, clock = () => new Date()) {
  return {
    async enquiry(data, key, ip) {
      if (!UUID.test(key || "")) throw new ApiError(400, "Please refresh the page and submit the form again.");
      if (data?._gotcha) return { message: "Your request has been received." };
      const now = clock(), cleaned = validate(data, true, now);
      const ref = db.collection("enquiries").doc(key.toLowerCase());
      const fingerprint = digest(JSON.stringify(cleaned));
      return db.runTransaction(async tx => {
        const existing = await tx.get(ref);
        if (existing.exists) {
          if (existing.data().fingerprint !== fingerprint) throw new ApiError(409, "The form has changed. Please refresh the page before sending a new request.");
          return { message: "Your request has been received.", reference: existing.data().reference, email_status: "queued" };
        }
        const consume = await rateLimit(tx, db, config, cleaned.email, "enquiry", ip, now);
        const record = { ...cleaned, id: ref.id, fingerprint, reference: ref.id.split("-")[0].toUpperCase(),
          preferredAt: cleaned.preferredAt ? Timestamp.fromDate(cleaned.preferredAt) : null,
          consentAt: Timestamp.fromDate(now), createdAt: Timestamp.fromDate(now), handled: false,
          meetingStatus: ["meeting", "chat"].includes(cleaned.kind) ? "requested" : null, meetingVersion: null };
        consume(); tx.create(ref, record);
        queueEmails(tx, db, enquiryEmails(record, config), now);
        return { message: "Your request has been received.", reference: record.reference, email_status: "queued" };
      });
    },

    async interest(data, ip) {
      if (data?._gotcha) return { message: "Thank you for your interest." };
      const now = clock(), cleaned = validate(data, false, now);
      const ref = db.collection("subscribers").doc(digest(cleaned.email));
      return db.runTransaction(async tx => {
        const existing = await tx.get(ref);
        const consume = await rateLimit(tx, db, config, cleaned.email, "interest", ip, now);
        const previous = existing.data();
        consume();
        const confirmationExpired = previous?.status === "pending" && previous.consentAt.toMillis() + 7 * 86400000 <= now.getTime();
        if (!existing.exists || previous.status === "unsubscribed" || confirmationExpired) {
          const subscriber = { ...cleaned, id: ref.id, nonce: randomUUID(), status: "pending", createdAt: previous?.createdAt || Timestamp.fromDate(now), consentAt: Timestamp.fromDate(now), confirmedAt: null, unsubscribedAt: null };
          tx.set(ref, subscriber);
          queueEmails(tx, db, welcomeEmails(subscriber, config, now), now);
        }
        // Identical response for new and existing registrations prevents email enumeration.
        return { message: "Thank you for registering your interest. If this is a new registration, a welcome email will follow.", email_status: "queued" };
      });
    },

    async registrationAction(token, purpose) {
      const now = clock(), payload = verifyToken(token, purpose, config.tokenSecret, now);
      const ref = db.collection("subscribers").doc(payload.id);
      return db.runTransaction(async tx => {
        const snapshot = await tx.get(ref), record = snapshot.data();
        if (!record || record.nonce !== payload.nonce) throw new ApiError(400, "This link is invalid or expired. Please register again or contact us for help.");
        if (purpose === "confirm") {
          if (record.status === "unsubscribed") throw new ApiError(400, "This registration has been removed. Please register again if you would like to hear from us.");
          if (record.status !== "confirmed") tx.update(ref, { status: "confirmed", confirmedAt: Timestamp.fromDate(now) });
          return { message: "Your email is confirmed. Thank you for your interest in Nsoroma Biotech." };
        }
        if (record.status !== "unsubscribed") tx.update(ref, { status: "unsubscribed", unsubscribedAt: Timestamp.fromDate(now) });
        return { message: "Your interest registration has been removed. You will not receive platform or training updates from this list." };
      });
    },

    async meeting(id, action, { start, url = "", duration = 30 } = {}) {
      if (!UUID.test(id) || !["confirm", "cancel"].includes(action)) throw new ApiError(400, "Supply an enquiry UUID and confirm or cancel.");
      const now = clock(), scheduled = start ? new Date(start) : null;
      if (action === "confirm") {
        if (typeof start !== "string" || !/(Z|[+-]\d{2}:\d{2})$/.test(start) || !scheduled || !Number.isFinite(scheduled.getTime()) || scheduled <= now) throw new ApiError(400, "Provide a future ISO meeting time with a UTC offset.");
        if (!Number.isInteger(duration) || duration < 15 || duration > 480) throw new ApiError(400, "Meeting duration must be 15–480 minutes.");
        if (url) {
          let parsed; try { parsed = new URL(url); } catch { throw new ApiError(400, "Use an HTTPS meeting URL."); }
          if (parsed.protocol !== "https:" || parsed.username || parsed.password || url.length > 2000) throw new ApiError(400, "Use an HTTPS meeting URL without credentials.");
        }
      }
      const ref = db.collection("enquiries").doc(id.toLowerCase());
      return db.runTransaction(async tx => {
        const snapshot = await tx.get(ref), existing = snapshot.data();
        if (!existing || !["meeting", "chat"].includes(existing.kind)) throw new ApiError(404, "Meeting request not found.");
        if (action === "cancel" && !existing.scheduledAt) throw new ApiError(400, "Confirm a meeting time before cancelling a scheduled meeting.");
        if (action === "cancel" && existing.meetingStatus === "cancelled") return existing;
        if (action === "confirm" && existing.meetingStatus === "confirmed" && existing.scheduledAt?.toMillis() === scheduled.getTime() && existing.meetingUrl === url && existing.durationMinutes === duration) return existing;
        const changes = { meetingStatus: action === "confirm" ? "confirmed" : "cancelled", meetingVersion: randomUUID(), updatedAt: Timestamp.fromDate(now) };
        if (action === "confirm") Object.assign(changes, { scheduledAt: Timestamp.fromDate(scheduled), durationMinutes: duration, meetingUrl: url });
        const record = { ...existing, ...changes };
        tx.update(ref, changes); queueEmails(tx, db, meetingEmails(record, config, now), now);
        return record;
      });
    },
  };
}
