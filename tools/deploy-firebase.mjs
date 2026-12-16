import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);
const { getProjectDefaultAccount } = require('firebase-tools/lib/auth');
const { requireAuth } = require('firebase-tools/lib/requireAuth');
const { checkBillingEnabled } = require('firebase-tools/lib/gcp/cloudbilling');
const { getConfig, updateConfig } = require('firebase-tools/lib/gcp/identityPlatform');
const project = 'nsoromabiotech';
const account = getProjectDefaultAccount(root);
if (!account) throw new Error('Sign in with npx firebase login before deploying.');
await requireAuth({ project, ...account, nonInteractive: true });
if (await checkBillingEnabled(project)) throw new Error('This deployment requires the no-billing Spark project. Billing was detected; no deployment was started.');
await build({ entryPoints: [resolve(root, 'firebase/client.mjs')], bundle: true, format: 'esm', minify: true,
  outfile: resolve(root, 'assets/js/firebase-spark.js'), target: 'es2022', legalComments: 'eof' });
const cli = resolve(root, 'node_modules/firebase-tools/lib/bin/firebase.js');
const deployed = spawnSync(process.execPath, [cli, 'deploy', '--only', 'auth,firestore', '--project', project, '--non-interactive'], { cwd: root, stdio: 'inherit' });
if (deployed.status !== 0) process.exit(deployed.status || 1);
let config = await getConfig(project);
if (!config.signIn?.anonymous?.enabled) throw new Error('Anonymous Authentication is not enabled; check the Firebase console.');
const domain = 'nsoromabiotech.github.io';
if (!config.authorizedDomains?.includes(domain)) {
  await updateConfig(project, { authorizedDomains: [...(config.authorizedDomains || []), domain] }, 'authorizedDomains');
}
if (await checkBillingEnabled(project, true)) throw new Error('Billing unexpectedly changed; verify the Firebase project plan.');
const synced = spawnSync(process.execPath, ['tools/sync.mjs'], { cwd: root, stdio: 'inherit' });
if (synced.status !== 0) process.exit(synced.status || 1);
console.log('Firebase Spark Authentication and Firestore deployed. No Functions, Scheduler, SMTP or billing changes were used. Publish the website through GitHub Pages.');
