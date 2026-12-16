import { initializeApp } from 'firebase/app';
import { initializeAuth, browserLocalPersistence, inMemoryPersistence, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, writeBatch, serverTimestamp, Timestamp } from 'firebase/firestore/lite';
import { prepareSubmission } from './validation.mjs';

let connection;
const mail = 'justiceoheneamofa@gmail.com';
async function connect() {
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
  const config = local ? { projectId: 'demo-nsoromabiotech', apiKey: 'demo-api-key', appId: 'demo-website' } : window.NSOROMA_CONFIG?.firebase;
  if (!config?.apiKey || config.projectId !== (local ? 'demo-nsoromabiotech' : 'nsoromabiotech')) throw new Error(`Online submission is unavailable. Please email ${mail}.`);
  const app = initializeApp(config);
  const auth = initializeAuth(app, { persistence: [browserLocalPersistence, inMemoryPersistence] });
  const db = getFirestore(app);
  if (local) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  await auth.authStateReady();
  return { auth, db };
}

function result(form, key) {
  return form === 'enquiries'
    ? { message: 'Your request has been saved. We’ll review it and reply by email. Meeting times await our confirmation.', reference: key.split('-')[0].toUpperCase() }
    : { message: 'Your interest has been saved. We’ll review your selected topics and contact you when there is relevant news. No automatic email is sent.' };
}

export async function submit(form, data, key) {
  const cleaned = prepareSubmission(data, form);
  try {
    connection ||= connect().catch(error => { connection = undefined; throw error; });
    const { auth, db } = await connection;
    const user = auth.currentUser || (await signInAnonymously(auth)).user;
    const fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(cleaned))))).map(value => value.toString(16).padStart(2, '0')).join('');
    const ref = doc(db, 'websiteSubmissions', user.uid, form, key);
    const previous = await getDoc(ref);
    if (previous.exists()) {
      if (previous.data().fingerprint !== fingerprint) throw new Error('The form has changed. Please refresh the page before sending another request.');
      return result(form, key);
    }
    const limit = doc(db, 'formLimits', user.uid, 'forms', form);
    const last = await getDoc(limit);
    if (last.exists() && Date.now() < last.data().lastAt.toMillis() + 60000) throw new Error('Please wait one minute before sending another submission of this type.');
    const record = { ...cleaned, uid: user.uid, fingerprint, createdAt: serverTimestamp(), status: form === 'enquiries' ? 'received' : 'unverified' };
    if (form === 'enquiries') record.preferredAt = cleaned.preferredAt === null ? null : Timestamp.fromMillis(cleaned.preferredAt);
    const batch = writeBatch(db);
    batch.set(ref, record);
    batch.set(limit, { lastAt: serverTimestamp(), submissionId: key });
    await batch.commit();
    return result(form, key);
  } catch (error) {
    if (['auth/quota-exceeded', 'auth/too-many-requests', 'resource-exhausted'].includes(error.code)) throw new Error(`Online submissions have reached their current limit. Please email ${mail}.`);
    if (error.code === 'permission-denied') throw new Error(`Please check your details and wait a minute before retrying, or email ${mail}.`);
    if (error.code) throw new Error(`We could not confirm the submission. Please retry, or email ${mail}.`);
    throw error;
  }
}
