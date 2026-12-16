import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { prepareSubmission } from '../validation.mjs';

const projectId = 'demo-nsoromabiotech';
if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) throw new Error('Run npm run backend:test; both emulators are required.');
let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId, firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') } });
});
beforeEach(async () => env.clearFirestore());
after(async () => env?.cleanup());

function record(uid, form, changes = {}) {
  const base = { name: 'Test Visitor', email: 'visitor@example.org', interests: ['genoflow'], consent: true,
    kind: 'general', message: 'A sufficiently detailed project enquiry for testing.' };
  const cleaned = prepareSubmission(base, form);
  return { ...cleaned, uid, fingerprint: 'a'.repeat(64), createdAt: serverTimestamp(), status: form === 'enquiries' ? 'received' : 'unverified', ...changes };
}
function refs(db, uid, form, id) {
  return { submission: doc(db, 'websiteSubmissions', uid, form, id), limit: doc(db, 'formLimits', uid, 'forms', form) };
}
function save(db, uid, form = 'enquiries', changes = {}, id = randomUUID()) {
  const { submission, limit } = refs(db, uid, form, id);
  const batch = writeBatch(db);
  batch.set(submission, record(uid, form, changes));
  batch.set(limit, { lastAt: serverTimestamp(), submissionId: id });
  return batch.commit();
}

test('saves both form types atomically for the authenticated visitor', async () => {
  const db = env.authenticatedContext('visitor').firestore();
  for (const form of ['enquiries', 'interests']) {
    const id = randomUUID();
    await assertSucceeds(save(db, 'visitor', form, {}, id));
    const saved = await assertSucceeds(getDoc(refs(db, 'visitor', form, id).submission));
    assert.equal(saved.data().status, form === 'enquiries' ? 'received' : 'unverified');
    assert.ok(saved.data().createdAt.toMillis() > 0);
  }
});

test('requires authentication and prevents writing under another visitor UID', async () => {
  await assertFails(save(env.unauthenticatedContext().firestore(), 'visitor'));
  await assertFails(save(env.authenticatedContext('attacker').firestore(), 'visitor'));
});

test('allows only an owner to get a specific record and denies all listing', async () => {
  const db = env.authenticatedContext('visitor').firestore();
  const id = randomUUID();
  await save(db, 'visitor', 'enquiries', {}, id);
  for (const context of [env.unauthenticatedContext(), env.authenticatedContext('other')]) {
    await assertFails(getDoc(refs(context.firestore(), 'visitor', 'enquiries', id).submission));
    await assertFails(getDoc(refs(context.firestore(), 'visitor', 'enquiries', id).limit));
  }
  await assertFails(getDocs(collection(db, 'websiteSubmissions', 'visitor', 'enquiries')));
  await assertFails(getDocs(collection(db, 'formLimits', 'visitor', 'forms')));
});

test('denies overwriting and deleting saved submissions and deleting limits', async () => {
  const db = env.authenticatedContext('visitor').firestore();
  const id = randomUUID();
  await save(db, 'visitor', 'enquiries', {}, id);
  const { submission, limit } = refs(db, 'visitor', 'enquiries', id);
  await assertFails(updateDoc(submission, { message: 'Changed' }));
  await assertFails(deleteDoc(submission));
  await assertFails(deleteDoc(limit));
});

test('requires a new submission and its matching limit in the same batch', async () => {
  const db = env.authenticatedContext('visitor').firestore();
  const { submission, limit } = refs(db, 'visitor', 'enquiries', randomUUID());
  await assertFails(setDoc(submission, record('visitor', 'enquiries')));
  await assertFails(setDoc(limit, { lastAt: serverTimestamp(), submissionId: submission.id }));
  const batch = writeBatch(db);
  batch.set(submission, record('visitor', 'enquiries'));
  batch.set(limit, { lastAt: serverTimestamp(), submissionId: randomUUID() });
  await assertFails(batch.commit());
});

test('enforces a minute between submissions and accepts a later submission', async () => {
  const db = env.authenticatedContext('visitor').firestore();
  await save(db, 'visitor');
  await assertFails(save(db, 'visitor'));
  await env.withSecurityRulesDisabled(async context => {
    await updateDoc(refs(context.firestore(), 'visitor', 'enquiries', randomUUID()).limit, { lastAt: Timestamp.fromMillis(Date.now() - 61000) });
  });
  await assertSucceeds(save(db, 'visitor'));
});

test('rejects invalid consent, status, email, name, topics, timestamps and extra fields at the database', async () => {
  const db = env.authenticatedContext('visitor').firestore();
  for (const changes of [
    { consent: false }, { status: 'confirmed' }, { email: 'bad@email' }, { email: 'bad space@example.org' },
    { name: '' }, { name: 'bad\nname' }, { interests: ['unauthorized'] }, { uid: 'other' },
    { fingerprint: 'bad' }, { createdAt: Timestamp.fromMillis(0) }, { mail: 'arbitrary email job' },
    { name: 'x'.repeat(121) }
  ]) await assertFails(save(db, 'visitor', 'interests', changes));
});

test('rejects incomplete, past and distant meetings, but saves a future meeting', async () => {
  const db = env.authenticatedContext('visitor').firestore();
  await assertFails(save(db, 'visitor', 'enquiries', { kind: 'meeting' }));
  const date = new Date(Date.now() + 86400000).toISOString();
  const meeting = { kind: 'meeting', preferred_date: date.slice(0, 10), preferred_time: date.slice(11, 16), timezone: 'Africa/Accra' };
  for (const millis of [0, Date.now() + 367 * 86400000]) {
    await assertFails(save(db, 'visitor', 'enquiries', { ...meeting, preferredAt: Timestamp.fromMillis(millis) }));
  }
  await assertSucceeds(save(db, 'visitor', 'enquiries', { ...meeting, preferredAt: Timestamp.fromDate(new Date(date)) }));
});

test('rejects unexpected form paths, malformed IDs and short project descriptions', async () => {
  const db = env.authenticatedContext('visitor').firestore();
  await assertFails(save(db, 'visitor', 'enquiries', {}, 'invalid-id'));
  await assertFails(save(db, 'visitor', 'enquiries', { message: 'short' }));
  await assertFails(setDoc(doc(db, 'websiteSubmissions', 'visitor', 'mail', randomUUID()), record('visitor', 'interests')));
});

test('keeps legacy server data and mail jobs inaccessible to browsers', async () => {
  const db = env.authenticatedContext('visitor').firestore();
  for (const name of ['enquiries', 'subscribers', 'mail', 'rateLimits']) {
    const ref = doc(db, name, 'private');
    await assertFails(getDoc(ref));
    await assertFails(setDoc(ref, { status: 'pending' }));
  }
});
