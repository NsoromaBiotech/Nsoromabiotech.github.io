import { readFileSync } from 'node:fs';
const target = process.argv[2] || 'assets/js/config.js';
const source = readFileSync(target, 'utf8').match(/window\.NSOROMA_CONFIG\s*=\s*(\{[^;]*\})\s*;/)?.[1];
if (!source) throw new Error('Public Firebase configuration is missing.');
const config = JSON.parse(source);
if (config.backend !== 'firebase-spark' || config.firebaseProjectId !== 'nsoromabiotech' || config.apiBaseUrl
  || config.firebase?.projectId !== 'nsoromabiotech' || !config.firebase?.apiKey
  || config.firebase?.appId !== '1:3171320506:web:022627c5c0b18c50727883') {
  throw new Error('Use the checked-in Firebase Spark web configuration; paid API endpoints are disabled.');
}
console.log('Public Firebase Spark configuration verified.');
