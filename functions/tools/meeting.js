import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { configuration } from "../src/config.js";
import { createService } from "../src/service.js";

const [id, action, ...args] = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
if (!id || !action) {
  console.error('Usage: npm run firebase:meeting -- ENQUIRY_UUID confirm --start 2027-01-15T14:00:00Z --url https://meet.google.com/your-meeting\n       npm run firebase:meeting -- ENQUIRY_UUID cancel');
  process.exit(1);
}
const projectId = process.env.FIRESTORE_EMULATOR_HOST ? "demo-nsoromabiotech" : "nsoromabiotech";
initializeApp({ projectId, ...(process.env.FIRESTORE_EMULATOR_HOST ? {} : { credential: applicationDefault() }) });
try {
  const record = await createService(getFirestore(), configuration()).meeting(id, action, {
    start: option("--start"), url: option("--url") || "", duration: Number(option("--duration") || 30),
  });
  console.log(`Meeting ${record.reference}: ${record.meetingStatus}. Email notices and reminders are stored in Firestore.`);
} catch (error) {
  console.error(error.status ? error.message : "Could not update the meeting. Check your Google application credentials and Firestore access.");
  process.exitCode = 1;
}
await getFirestore().terminate();
