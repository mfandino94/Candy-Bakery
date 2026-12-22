// Makes android/out/CandyBakery.apk with the Android SDK tools alone. Run: node android/build.mjs
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { randomBytes } from 'node:crypto';
import path from 'node:path';

const here = import.meta.dirname, out = path.join(here, 'out'), at = (...p) => path.join(out, ...p);
const sdk = process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
const newest = (dir) => path.join(sdk, dir, readdirSync(path.join(sdk, dir)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1));
const tools = newest('build-tools'), android = path.join(newest('platforms'), 'android.jar');
const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: 'inherit' });

rmSync(out, { recursive: true, force: true });
mkdirSync(at('classes'), { recursive: true });
cpSync(path.join(here, '..', 'game'), at('assets'), { recursive: true });
for (const f of ['sw.js', 'app.webmanifest', 'assets/manifest.json']) rmSync(at('assets', f)); // only the website needs these
cpSync(path.join(here, 'app.js'), at('assets', 'app.js'));
const page = readFileSync(at('assets', 'index.html'), 'utf8'), first = '<script src="ga-kernel.js">';
if (!page.includes(first)) throw new Error('index.html has changed: app.js must load before the other scripts');
writeFileSync(at('assets', 'index.html'), page.replace(first, `<script src="app.js"></script>\n${first}`).replace('<link rel="manifest" href="app.webmanifest">', ''));
cpSync(path.join(here, 'res'), at('res'), { recursive: true });
mkdirSync(at('res', 'drawable-nodpi'));
cpSync(path.join(here, '..', 'game', 'icons', '512.png'), at('res', 'drawable-nodpi', 'cake.png'));

run(path.join(tools, 'aapt2'), 'compile', '--dir', at('res'), '-o', at('res.zip'));
run(path.join(tools, 'aapt2'), 'link', '-I', android, '--manifest', path.join(here, 'AndroidManifest.xml'), '-o', at('bare.apk'), at('res.zip'));
run('javac', '--release', '17', '-Xlint:-options', '-classpath', android, '-d', at('classes'), path.join(here, 'src/game/candybakery/MainActivity.java'));
const classes = readdirSync(at('classes/game/candybakery')).map((f) => at('classes/game/candybakery', f));
run('java', '-cp', path.join(tools, 'lib', 'd8.jar'), 'com.android.tools.r8.D8', '--release', '--min-api', '26', '--lib', android, '--output', out, ...classes);
// jar, not aapt2, packs the game: on Windows aapt2 writes folder names with backslashes, which a phone cannot open.
run('jar', '--update', '--no-manifest', '--file', at('bare.apk'), '-C', out, 'classes.dex', '-C', out, 'assets');
run(path.join(tools, 'zipalign'), '-f', '-P', '16', '4', at('bare.apk'), at('aligned.apk'));

// Phones accept an update only when it is signed with the same key, so the key is made once and kept outside the repo.
const key = path.join(homedir(), '.android', 'candy-bakery.jks'), pass = path.join(homedir(), '.android', 'candy-bakery.pass');
if (!existsSync(key)) {
  mkdirSync(path.dirname(key), { recursive: true });
  writeFileSync(pass, randomBytes(24).toString('hex'), { flag: 'wx', mode: 0o600 });
  run('keytool', '-genkeypair', '-keystore', key, '-storepass:file', pass, '-alias', 'app', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '20000', '-dname', 'CN=Candy Bakery');
}
run('java', '-jar', path.join(tools, 'lib', 'apksigner.jar'), 'sign', '--ks', key, '--ks-pass', `file:${pass}`, '--out', at('CandyBakery.apk'), at('aligned.apk'));
console.log(at('CandyBakery.apk'));
