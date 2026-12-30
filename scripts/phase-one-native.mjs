// Prepare a separate native checkout. Never mutate the regular app's lockfile,
// native projects or installed plugins. No signing, uploading or store writes.
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';

const target = process.argv[2];
const mode = process.env.VITE_PHASE_ONE;
function requireSetting(ok, message) {
  if (!ok) throw Error(message);
}
requireSetting(['ios', 'android'].includes(target), 'Choose ios or android');
requireSetting(['off', 'styles', 'city'].includes(mode), 'Choose a VITE_PHASE_ONE mode');
const key = process.env[target === 'ios' ? 'VITE_RC_IOS' : 'VITE_RC_ANDROID'];
requireSetting(key && (key.startsWith('test_') || key.startsWith(target === 'ios' ? 'appl_' : 'goog_')),
  'Provide the matching platform public SDK key');
if (mode === 'city') {
  for (const name of ['VITE_SPONSOR_NAME', 'VITE_SPONSOR_COPY', 'VITE_SPONSOR_UNTIL', 'VITE_AD_REPORT_EMAIL']) {
    requireSetting(process.env[name]?.trim(), 'Missing ' + name);
  }
  requireSetting(Date.parse(process.env.VITE_SPONSOR_UNTIL) > Date.now(), 'Sponsor expired or invalid');
}
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const cwd = mkdtempSync(resolve(tmpdir(), 'word-tower-native-'));
const env = { ...process.env };
delete env[target === 'ios' ? 'VITE_RC_ANDROID' : 'VITE_RC_IOS'];
if (mode !== 'city') for (const name of Object.keys(env)) {
  if (name.startsWith('VITE_SPONSOR_') || name === 'VITE_AD_REPORT_EMAIL') delete env[name];
}
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd, env, stdio: 'inherit' });
console.log('Staging committed HEAD in', cwd);
run('git', 'clone', '--local', '--no-hardlinks', '--single-branch', root, '.');
run('npm', 'ci');
run('npm', 'install', '--save-exact', '@revenuecat/purchases-capacitor@15.5.2');
run('npm', 'test');
run('npm', 'run', 'build');
run('npm', 'run', 'cap', '--', 'sync', target);
console.log('Native project ready for device checks in', resolve(cwd, target));
