// The repeatable browser acceptance run: everything a machine can say about a change,
// in one command. It does not say whether the change is good. Read the screens.
//
//   pnpm accept                 interaction, vanilla, axe and visual comparison
//   pnpm accept --update        also rewrite the visual baselines, after a reviewer has
//                               looked at what changed
//
// Starts a dev server of its own on a free port, and stops it again. It never uses one that is
// already running: that one may serve another checkout, or a path from before a file moved (#120).
// Prints the browser and platform, so a result says what it was measured on.
import { spawn, spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { platform, release } from 'node:os';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workbench = resolve(root, 'apps/workbench');
const update = process.argv.includes('--update');
const shell = process.platform === 'win32';

const port = await new Promise((done, fail) => {
  const probe = createServer().on('error', fail);
  probe.listen(0, 'localhost', () => {
    const free = probe.address().port;
    probe.close(() => done(free));
  });
});
const url = `http://localhost:${port}`;
const running = async () => fetch(url).then(() => true, () => false);

let server = null;
function stopServer() {
  if (!server) return;
  const { pid } = server;
  server = null;
  if (shell) spawnSync('taskkill', ['/pid', String(pid), '/t', '/f'], { stdio: 'ignore' });
  else try { process.kill(-pid); } catch { /* It has already gone. */ }
}
// However this run ends, a server it started does not outlive it.
process.on('exit', stopServer);
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(1));

// strictPort: if something takes the port first, this fails rather than testing that something.
let ended = false;
server = spawn('pnpm', ['exec', 'vite', '--port', String(port), '--strictPort'], { cwd: workbench, stdio: 'ignore', shell, detached: !shell });
server.on('exit', () => { ended = true; });
for (let i = 0; i < 60 && !ended && !(await running()); i++) await new Promise((done) => setTimeout(done, 500));
if (ended || !(await running())) {
  console.error('The dev server did not start.');
  process.exit(1);
}

const { chromium } = createRequire(resolve(workbench, 'package.json'))('playwright');
const browser = await chromium.launch();
console.log(`Environment: Chromium ${browser.version()}, ${platform()} ${release()}, node ${process.version}`);
await browser.close();

const results = [];
function step(name, command, args, cwd = root) {
  console.log(`\n--- ${name}`);
  const { status } = spawnSync(command, args, { cwd, stdio: 'inherit', shell, env: { ...process.env, DATUM_WORKBENCH_URL: url } });
  results.push([name, status === 0]);
}

step('Interaction', 'node', ['apps/workbench/scripts/interact.mjs', '--url', url]);
step('Vanilla consumer', 'node', ['apps/workbench/scripts/vanilla.mjs']);
const AXE = [
  ['--pages', 'components,compositions,foundations,screen-studio,screen-geo,screen-translation,screen-startup,screen-languages', '--themes', 'dark,light'],
  ['--pages', 'screen-studio', '--themes', 'dark', '--density', 'touch', '--locale', 'ja'],
  ['--pages', 'screen-studio', '--themes', 'light', '--width', '640', '--height', '800'],
  ['--pages', 'screen-studio', '--themes', 'dark', '--query', 'fixture=validation'],
  ['--pages', 'screen-studio', '--themes', 'dark', '--query', 'fixture=stress'],
  // The blue palette (decisions/0063): every contrast axe measures, in both themes.
  ['--pages', 'components,compositions,foundations,screen-languages', '--themes', 'dark,light', '--query', 'palette=blue'],
];
AXE.forEach((args, i) => step(`Screens and axe ${i + 1} of ${AXE.length}`, 'node', ['apps/workbench/scripts/shoot.mjs', '--url', url, '--out', `apps/workbench/screenshots/accept-${i}`, ...args]));
step('Visual comparison', 'pnpm', ['exec', 'playwright', 'test', ...(update ? ['--update-snapshots'] : [])], workbench);

stopServer();

console.log('\n--- Summary');
for (const [name, ok] of results) console.log(`${ok ? 'pass' : 'FAIL'}  ${name}`);
const failed = results.filter(([, ok]) => !ok).length;
console.log(failed ? `\n${failed} failed` : '\nall passed. Passing does not prove the screens are good: read them.');
process.exit(failed ? 1 : 0);
