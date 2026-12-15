import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { randomUUID } from "node:crypto";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { configuration } from "../src/config.js";
import { createApp } from "../src/app.js";
import { createService } from "../src/service.js";
import { validate } from "../src/validation.js";
import { digest, signToken, verifyToken } from "../src/tokens.js";
import { deliverMail, sweepMail } from "../src/worker.js";

if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Tests require the Firestore emulator; production access is prohibited.");
const projectId = "demo-nsoromabiotech";
const firebase = initializeApp({ projectId }), db = getFirestore(firebase);
const config = configuration({ emailLimit: 10, tokenSecret: "private-test-secret", siteUrl: "https://nsoromabiotech.github.io" });
let now = new Date("2027-01-01T12:00:00Z");
const clock = () => now;
const service = createService(db, config, clock);
const form = overrides => ({ name: "Test Visitor", email: "visitor@example.com", consent: true, interests: ["bioinformatics"], kind: "quote", message: "We need support with a research project.", ...overrides });
const count = async collection => (await db.collection(collection).get()).size;
const timestamp = date => Timestamp.fromDate(date);
const jobRef = key => db.collection("mail").doc(digest(key));
const mockMailer = (fail = false) => ({ messages: [], async sendMail(message) { this.messages.push(message); if (fail) { const error = new Error("sensitive credential and address"); error.name = "SMTPError"; error.responseCode = 421; throw error; } return { accepted: [message.to] }; } });
let server, base;

before(async () => {
  server = createApp(db, config, clock).listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(async () => {
  now = new Date("2027-01-01T12:00:00Z");
  const response = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${projectId}/databases/(default)/documents`, { method: "DELETE" });
  assert.equal(response.ok, true);
});
after(async () => { await new Promise(resolve => server.close(resolve)); await db.terminate(); await deleteApp(firebase); });

test("validates types, consent, interests and header fields", () => {
  for (const overrides of [{ consent: "true" }, { name: "Name\r\nInjected" }, { email: "invalid@" }, { interests: ["unknown"] }, { interests: "bioinformatics" }, { kind: "toString" }, { message: "short" }, { name: {} }, { email: "person@example.com\r\nBcc: x@example.com" }]) assert.throws(() => validate(form(overrides), true, now), { status: 400 });
  assert.throws(() => validate([], true, now), { status: 400 });
  assert.equal(validate(form({ email: " VISITOR@EXAMPLE.COM " }), true, now).email, "visitor@example.com");
});

test("converts meeting time zones and rejects past, impossible or incomplete dates", () => {
  const meeting = form({ kind: "meeting", preferred_date: "2027-01-02", preferred_time: "14:30", timezone: "Africa/Accra" });
  assert.equal(validate(meeting, true, now).preferredAt.toISOString(), "2027-01-02T14:30:00.000Z");
  assert.equal(validate({ ...meeting, timezone: "America/New_York" }, true, now).preferredAt.toISOString(), "2027-01-02T19:30:00.000Z");
  for (const overrides of [{ preferred_date: "2026-12-31" }, { preferred_date: "2027-02-30" }, { preferred_time: "24:30" }, { preferred_time: "" }, { timezone: "Invalid/Zone" }, { preferred_date: "2027-03-14", preferred_time: "02:30", timezone: "America/New_York" }]) assert.throws(() => validate({ ...meeting, ...overrides }, true, now), { status: 400 });
});

test("API enforces allowed origins, JSON size, type and consent", async () => {
  const post = (body, headers = {}) => fetch(`${base}/api/enquiries/`, { method: "POST", headers: { Origin: config.siteUrl, "Content-Type": "application/json", "Idempotency-Key": randomUUID(), ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
  assert.equal((await post(form(), { Origin: "https://untrusted.example" })).status, 403);
  assert.equal((await post(form(), { Origin: "" })).status, 403);
  assert.equal((await post("hello", { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await post("{invalid")).status, 400);
  assert.equal((await post(form({ message: "x".repeat(17000) }))).status, 413);
  assert.equal((await post(form({ consent: false }))).status, 400);
  const response = await post(form());
  assert.equal(response.status, 202); assert.equal(response.headers.get("Access-Control-Allow-Origin"), config.siteUrl);
  assert.equal((await fetch(`${base}/api/health/`)).status, 200);
});

test("saves enquiry and two email jobs atomically; concurrent retries are idempotent", async () => {
  const id = randomUUID();
  const results = await Promise.all([service.enquiry(form(), id, "127.0.0.1"), service.enquiry(form(), id, "127.0.0.1")]);
  assert.equal(results[0].reference, results[1].reference);
  assert.equal(await count("enquiries"), 1); assert.equal(await count("mail"), 2);
  await assert.rejects(service.enquiry(form({ message: "This is a different message for another project." }), id, "127.0.0.1"), { status: 409 });
  await assert.rejects(service.enquiry(form(), "not-a-uuid", "127.0.0.1"), { status: 400 });
});

test("rate limits persist in Firestore and reject without partial records", async () => {
  const limited = createService(db, { ...config, emailLimit: 1 }, clock);
  await limited.enquiry(form(), randomUUID(), "127.0.0.1");
  await assert.rejects(limited.enquiry(form(), randomUUID(), "127.0.0.1"), { status: 429 });
  assert.equal(await count("enquiries"), 1); assert.equal(await count("mail"), 2);
  const buckets = await db.collection("rateLimits").get();
  assert.ok(buckets.docs.every(doc => !JSON.stringify(doc.data()).includes("visitor@example.com")));
});

test("honeypots create no records and email HTML escapes visitor content", async () => {
  await service.enquiry(form({ _gotcha: "robot" }), randomUUID(), "127.0.0.1");
  assert.equal(await count("enquiries"), 0);
  const id = randomUUID();
  await service.enquiry(form({ message: '<script>alert("visitor text")</script> research enquiry' }), id, "127.0.0.1");
  const owner = (await jobRef(`enquiry:${id}:owner`).get()).data();
  const receipt = (await jobRef(`enquiry:${id}:receipt`).get()).data();
  assert.ok(owner.html.includes("&lt;script&gt;")); assert.ok(!owner.html.includes("<script>"));
  assert.ok(!receipt.text.includes("visitor text")); assert.equal(owner.replyTo, "visitor@example.com");
});

test("registration deduplicates, confirms explicitly and rotates consent links after removal", async () => {
  const first = await service.interest(form(), "127.0.0.1");
  const second = await service.interest(form(), "127.0.0.1");
  assert.deepEqual(first, second); assert.equal(await count("subscribers"), 1); assert.equal(await count("mail"), 2);
  const ref = db.collection("subscribers").doc(digest("visitor@example.com"));
  const original = (await ref.get()).data();
  const confirmation = signToken(original, "confirm", config.tokenSecret, now);
  const removal = signToken(original, "unsubscribe", config.tokenSecret, now);
  assert.equal((await ref.get()).data().status, "pending");
  await service.registrationAction(confirmation, "confirm");
  assert.equal((await ref.get()).data().status, "confirmed");
  await service.registrationAction(removal, "unsubscribe");
  assert.equal((await ref.get()).data().status, "unsubscribed");
  await assert.rejects(service.registrationAction(confirmation, "confirm"), { status: 400 });
  await service.interest(form(), "127.0.0.1");
  assert.notEqual((await ref.get()).data().nonce, original.nonce);
  await assert.rejects(service.registrationAction(removal, "unsubscribe"), { status: 400 });
  assert.equal(await count("mail"), 4);
});

test("signed links reject tampering and wrong purposes; confirmation expires after seven days", () => {
  const record = { id: digest("visitor@example.com"), nonce: randomUUID() };
  const token = signToken(record, "confirm", config.tokenSecret, now);
  assert.throws(() => verifyToken(`${token}tampered`, "confirm", config.tokenSecret, now), { status: 400 });
  assert.throws(() => verifyToken(token, "unsubscribe", config.tokenSecret, now), { status: 400 });
  assert.throws(() => verifyToken(token, "confirm", config.tokenSecret, new Date(now.getTime() + 8 * 86400000)), { status: 400 });
  const removal = signToken(record, "unsubscribe", config.tokenSecret, now);
  assert.equal(verifyToken(removal, "unsubscribe", config.tokenSecret, new Date(now.getTime() + 365 * 86400000)).id, record.id);
});

test("registering again renews an expired pending confirmation without duplicating recent registrations", async () => {
  await service.interest(form(), "127.0.0.1");
  const ref = db.collection("subscribers").doc(digest("visitor@example.com"));
  const original = (await ref.get()).data();
  const oldRemoval = signToken(original, "unsubscribe", config.tokenSecret, now);
  now = new Date(now.getTime() + 8 * 86400000);
  await service.interest(form(), "127.0.0.1");
  const renewed = (await ref.get()).data();
  assert.notEqual(renewed.nonce, original.nonce);
  assert.equal(renewed.createdAt.toMillis(), original.createdAt.toMillis());
  assert.equal(await count("mail"), 4);
  await assert.rejects(service.registrationAction(oldRemoval, "unsubscribe"), { status: 400 });
  await service.interest(form(), "127.0.0.1");
  assert.equal(await count("mail"), 4);
  await service.registrationAction(signToken(renewed, "confirm", config.tokenSecret, now), "confirm");
  assert.equal((await ref.get()).data().status, "confirmed");
});

test("mail leases prevent concurrent delivery and retain a stable Message-ID", async () => {
  const id = randomUUID(); await service.enquiry(form(), id, "127.0.0.1");
  const mailer = mockMailer(), ref = jobRef(`enquiry:${id}:receipt`);
  const result = await Promise.all([deliverMail(db, ref, config, mailer, clock), deliverMail(db, ref, config, mailer, clock)]);
  assert.equal(result.filter(Boolean).length, 1); assert.equal(mailer.messages.length, 1);
  assert.equal((await ref.get()).data().status, "sent");
  assert.ok(mailer.messages[0].messageId.includes(ref.id));
});

test("SMTP failure backs off, recovers and leaves exhausted jobs visible", async () => {
  const id = randomUUID(); await service.enquiry(form(), id, "127.0.0.1");
  const ref = jobRef(`enquiry:${id}:receipt`), failing = mockMailer(true);
  assert.equal(await deliverMail(db, ref, config, failing, clock), false);
  const failed = (await ref.get()).data();
  assert.equal(failed.lastError, "SMTPError (421)"); assert.equal(failed.status, "pending");
  assert.equal(await deliverMail(db, ref, config, failing, clock), false); assert.equal(failing.messages.length, 1);
  now = new Date(now.getTime() + 31000);
  const successful = mockMailer(); assert.equal(await deliverMail(db, ref, config, successful, clock), true);
  assert.equal(successful.messages[0].messageId, failing.messages[0].messageId);
  const owner = jobRef(`enquiry:${id}:owner`);
  await owner.update({ attempts: 5 });
  await deliverMail(db, owner, config, failing, clock);
  assert.equal((await owner.get()).data().status, "failed");
});

test("scheduled sweep recovers abandoned leases and excludes future jobs", async () => {
  const id = randomUUID(); await service.enquiry(form(), id, "127.0.0.1");
  await jobRef(`enquiry:${id}:owner`).update({ lease: "crashed-worker", lockedUntil: Timestamp.fromMillis(now.getTime() - 1), nextAttemptAt: Timestamp.fromMillis(now.getTime() - 1), attempts: 1 });
  await jobRef(`enquiry:${id}:receipt`).update({ nextAttemptAt: Timestamp.fromMillis(now.getTime() + 86400000) });
  const mailer = mockMailer(); assert.equal(await sweepMail(db, config, mailer, clock), 1);
  assert.equal(mailer.messages.length, 1);
});

test("confirmation schedules reminders; rescheduling and cancellation invalidate earlier jobs", async () => {
  const id = randomUUID();
  await service.enquiry(form({ kind: "meeting", preferred_date: "2027-01-03", preferred_time: "14:00", timezone: "Africa/Accra" }), id, "127.0.0.1");
  const confirmed = await service.meeting(id, "confirm", { start: "2027-01-03T14:00:00Z", url: "https://meet.google.com/test", duration: 30 });
  assert.equal(confirmed.meetingStatus, "confirmed"); assert.equal(await count("mail"), 7);
  await service.meeting(id, "confirm", { start: "2027-01-03T14:00:00Z", url: "https://meet.google.com/test", duration: 30 });
  assert.equal(await count("mail"), 7);
  const original = jobRef(`meeting:${id}:${confirmed.meetingVersion}:reminder:24:visitor`);
  assert.equal((await original.get()).data().nextAttemptAt.toDate().toISOString(), "2027-01-02T14:00:00.000Z");
  const changed = await service.meeting(id, "confirm", { start: "2027-01-04T14:00:00+00:00", url: "https://meet.google.com/test" });
  assert.notEqual(changed.meetingVersion, confirmed.meetingVersion);
  await original.update({ nextAttemptAt: timestamp(now) });
  const mailer = mockMailer(); await deliverMail(db, original, config, mailer, clock);
  assert.equal((await original.get()).data().status, "cancelled"); assert.equal(mailer.messages.length, 0);
  const cancelled = await service.meeting(id, "cancel");
  assert.equal(cancelled.meetingStatus, "cancelled");
  const currentNotice = jobRef(`meeting:${id}:${changed.meetingVersion}:notice`);
  await deliverMail(db, currentNotice, config, mailer, clock);
  assert.equal((await currentNotice.get()).data().status, "cancelled");
  const cancellation = jobRef(`meeting:${id}:${cancelled.meetingVersion}:notice`);
  assert.equal(await deliverMail(db, cancellation, config, mailer, clock), true);
  assert.ok(mailer.messages[0].subject.includes("cancelled"));
});

test("meeting administration rejects unsafe URLs, past or offset-free times", async () => {
  const id = randomUUID();
  for (const options of [{ start: "2027-01-03T14:00:00" }, { start: "2026-01-03T14:00:00Z" }, { start: "2027-01-03T14:00:00Z", url: "javascript:alert(1)" }, { start: "2027-01-03T14:00:00Z", duration: 1 }]) await assert.rejects(service.meeting(id, "confirm", options), { status: 400 });
});

test("removed subscribers never receive their queued welcome email", async () => {
  await service.interest(form(), "127.0.0.1");
  const subscriber = (await db.collection("subscribers").doc(digest("visitor@example.com")).get()).data();
  await service.registrationAction(signToken(subscriber, "unsubscribe", config.tokenSecret, now), "unsubscribe");
  const ref = jobRef(`interest:${subscriber.id}:${subscriber.nonce}:welcome`), mailer = mockMailer();
  await deliverMail(db, ref, config, mailer, clock);
  assert.equal(mailer.messages.length, 0); assert.equal((await ref.get()).data().status, "cancelled");
});

test("Firestore rules deny direct public reads and writes to every backend collection", async () => {
  await service.enquiry(form(), randomUUID(), "127.0.0.1");
  const root = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${projectId}/databases/(default)/documents`;
  for (const collection of ["enquiries", "subscribers", "mail", "rateLimits", "unknown"]) {
    const read = await fetch(`${root}/${collection}`); assert.equal(read.status, 403, collection);
    const write = await fetch(`${root}/${collection}?documentId=unauthorized`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: { status: { stringValue: "confirmed" } } }) });
    assert.equal(write.status, 403, collection);
  }
});
