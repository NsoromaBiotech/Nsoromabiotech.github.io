import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteApp, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { submit } from '../client.mjs';

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) throw new Error('Run npm run backend:test; both emulators are required.');
let env;
before(async () => {
  globalThis.location = { hostname: 'localhost' };
  env = await initializeTestEnvironment({ projectId: 'demo-nsoromabiotech' });
  await env.clearFirestore();
});
after(async () => {
  await deleteApp(getApp());
  await env?.cleanup();
  delete globalThis.location;
});

test('real anonymous sign-in saves an enquiry, retries without duplication, and rejects a changed retry', async () => {
  const key = randomUUID();
  const data = { name: 'Client Test', email: 'client@example.org', interests: ['bioinformatics'], consent: true,
    kind: 'meeting', message: 'Please discuss a research workflow with our team.', preferred_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10), preferred_time: '14:30', timezone: 'Africa/Accra' };
  const saved = await submit('enquiries', data, key);
  assert.equal(saved.reference, key.split('-')[0].toUpperCase());
  const uid = getAuth().currentUser.uid;
  await env.withSecurityRulesDisabled(async context => {
    const record = await getDoc(doc(context.firestore(), 'websiteSubmissions', uid, 'enquiries', key));
    assert.equal(record.data().preferredAt.toDate().toISOString(), `${data.preferred_date}T14:30:00.000Z`);
    assert.equal(record.data().email, data.email);
    assert.equal(record.data().status, 'received');
  });
  assert.deepEqual(await submit('enquiries', data, key), saved);
  await assert.rejects(submit('enquiries', { ...data, message: data.message + ' Changed.' }, key), /form has changed/);
  await assert.rejects(submit('enquiries', data, randomUUID()), /wait one minute/);
});

test('the same anonymous visitor can save a separate interest registration', async () => {
  const key = randomUUID();
  const data = { name: 'Client Test', email: 'client@example.org', interests: ['academy'], consent: true };
  const saved = await submit('interests', data, key);
  assert.match(saved.message, /No automatic email/);
  await env.withSecurityRulesDisabled(async context => {
    const record = await getDoc(doc(context.firestore(), 'websiteSubmissions', getAuth().currentUser.uid, 'interests', key));
    assert.equal(record.data().status, 'unverified');
    assert.deepEqual(record.data().interests, ['academy']);
  });
  assert.deepEqual(await submit('interests', data, key), saved);
});
