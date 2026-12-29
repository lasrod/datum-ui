// The repeatable browser acceptance run: everything a machine can say about a change,
// in one command. It does not say whether the change is good. Read the screens.
//
//   pnpm accept                 interaction, vanilla, axe and visual comparison, in Chromium
//   pnpm accept --update        also rewrite the visual baselines, after a reviewer has
//                               looked at what changed
//   pnpm accept --engine firefox
//   pnpm accept --engine webkit interaction, vanilla and axe in that engine. No visual comparison: the
//                               baselines are Chromium's, on Windows
//   pnpm accept --part 1/3      one of three equal parts of the same steps, as CI runs them on three machines
//                               (docs/decisions/0090). --list names the steps of a run and does none of them
//
// Every engine also renders the pages right to left and, but in WebKit, which has no such mode, in
// forced colours: axe on each, and the checks of both in interaction (rtl-and-forced-colours.mjs).
//
// Builds the workbench once and serves that on a free port of its own, and stops it again. It never uses a server
// that is already running: that one may serve another checkout, or a path from before a file moved (#120).
// The build is React's development one, as `pnpm dev` serves: its warnings are errors in the console, which the axe
// step fails on. It is in one file, where the dev server asks for hundreds at each page load: in Firefox a load took
// twice as long, and one on GitHub more than its 30 s (#390).
// Prints the browser and platform, so a result says what it was measured on.
import { annotateFailure } from '../apps/workbench/scripts/browser-failure.mjs';
import { groupOf, pick } from '../apps/workbench/scripts/families.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { platform, release, tmpdir } from 'node:os';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workbench = resolve(root, 'apps/workbench');
const update = process.argv.includes('--update');
const engine = process.argv.includes('--engine') ? process.argv[process.argv.indexOf('--engine') + 1] : 'chromium';
if (!['chromium', 'firefox', 'webkit'].includes(engine)) {
  console.error(`--engine is chromium, firefox or webkit, not ${engine}`);
  process.exit(1);
}
if (update && engine !== 'chromium') {
  console.error('--update rewrites the visual baselines, which are Chromium\'s: run it without --engine');
  process.exit(1);
}
const shell = process.platform === 'win32';

const port = await new Promise((done, fail) => {
  const probe = createServer().on('error', fail);
  probe.listen(0, '127.0.0.1', () => {
    const free = probe.address().port;
    probe.close(() => done(free));
  });
});
// The address, not localhost: a server on ::1 alone keeps Firefox waiting 2 s for each page while it tries 127.0.0.1.
const url = `http://127.0.0.1:${port}`;
const began = performance.now();
const since = (from) => `${Math.round((performance.now() - from) / 1000)} s`;
const running = async () => fetch(url).then(() => true, () => false);

// One part of several has its share of the interaction's families, which interact.mjs picks, and of the other steps,
// by the seconds they took in Chromium on GitHub. Where a time is missing or old, the parts are less even; every step
// is still in exactly one.
const part = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1] : undefined;
const STEP_SECONDS = {
  'Visual comparison': 160, 'Vanilla consumer': 37, 'Screens and axe 1': 73, 'Screens and axe 2': 3, 'Screens and axe 3': 3,
  'Screens and axe 4': 3, 'Screens and axe 5': 3, 'Screens and axe 6': 60, 'Screens and axe 7': 66, 'Screens and axe 8': 30,
};
const others = [];
const add = (name, command, args, cwd) => others.push({ name, command, args, cwd });
add('Vanilla consumer', 'node', ['apps/workbench/scripts/vanilla.mjs', '--engine', engine]);
const SCREENS = 'components,compositions,screen-studio,screen-geo,screen-translation';
const AXE = [
  ['--pages', 'components,compositions,foundations,screen-studio,screen-geo,screen-translation,screen-startup,screen-languages', '--themes', 'dark,light'],
  ['--pages', 'screen-studio', '--themes', 'dark', '--density', 'touch', '--locale', 'ja'],
  ['--pages', 'screen-studio', '--themes', 'light', '--width', '640', '--height', '800'],
  ['--pages', 'screen-studio', '--themes', 'dark', '--query', 'fixture=validation'],
  ['--pages', 'screen-studio', '--themes', 'dark', '--query', 'fixture=stress'],
  // The blue palette (decisions/0063): every contrast axe measures, in both themes.
  ['--pages', 'components,compositions,foundations,screen-languages', '--themes', 'dark,light', '--query', 'palette=blue'],
  // Right to left, and forced colours (#63): WebKit forces no colour, so it has no forced-colours run.
  ['--pages', SCREENS, '--themes', 'dark,light', '--dir', 'rtl'],
  ...(engine === 'webkit' ? [] : [['--pages', SCREENS, '--themes', 'dark', '--forced-colors', 'active']]),
];
// Each engine's screenshots go to a folder of their own, so a run in one does not overwrite another's.
const shots = engine === 'chromium' ? 'accept' : `accept-${engine}`;
AXE.forEach((args, i) => add(`Screens and axe ${i + 1}`, 'node',
  ['apps/workbench/scripts/shoot.mjs', '--url', url, '--engine', engine, '--out', `apps/workbench/screenshots/${shots}-${i}`, ...args]));
if (engine === 'chromium') add('Visual comparison', 'pnpm', ['exec', 'playwright', 'test', ...(update ? ['--update-snapshots'] : [])], workbench);
const steps = [
  { name: 'Interaction', command: 'node', args: ['apps/workbench/scripts/interact.mjs', '--url', url, '--engine', engine, ...(part ? ['--group', part] : [])] },
  ...pick(others, groupOf(part), STEP_SECONDS),
];
if (process.argv.includes('--list')) {
  for (const { name } of steps) console.log(name);
  process.exit(0);
}

let server = null;
function stopServer() {
  if (!server) return;
  const { pid } = server;
  server = null;
  if (shell) spawnSync('taskkill', ['/pid', String(pid), '/t', '/f'], { stdio: 'ignore' });
  else try { process.kill(-pid); } catch { /* It has already gone. */ }
}
const built = mkdtempSync(join(tmpdir(), 'datum-accept-'));
// However this run ends, a server it started does not outlive it, and neither does the build.
process.on('exit', () => {
  stopServer();
  rmSync(built, { recursive: true, force: true, maxRetries: 5 });
});
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(1));

const build = spawnSync('pnpm', ['exec', 'vite', 'build', '--mode', 'development', '--minify', 'false', '--outDir', built, '--emptyOutDir', '--logLevel', 'warn'],
  { cwd: workbench, stdio: 'inherit', shell, env: { ...process.env, NODE_ENV: 'development' } });
if (build.status !== 0) {
  console.error('The workbench did not build.');
  process.exit(1);
}

// strictPort: if something takes the port first, this fails rather than testing that something.
let ended = false;
server = spawn('pnpm', ['exec', 'vite', 'preview', '--outDir', built, '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: workbench, stdio: 'ignore', shell, detached: !shell });
server.on('exit', () => { ended = true; });
for (let i = 0; i < 60 && !ended && !(await running()); i++) await new Promise((done) => setTimeout(done, 500));
if (ended || !(await running())) {
  console.error('The server did not start.');
  process.exit(1);
}

const playwright = createRequire(resolve(workbench, 'package.json'))('playwright');
const browser = await playwright[engine].launch();
const ENGINE = { chromium: 'Chromium', firefox: 'Firefox', webkit: 'WebKit' }[engine];
console.log(`Environment: ${ENGINE} ${browser.version()}, ${platform()} ${release()}, node ${process.version}`);
await browser.close();
console.log(`Started in ${since(began)}`);

const results = [];
function step(name, command, args, cwd = root) {
  console.log(`\n--- ${name}`);
  const from = performance.now();
  const { status } = spawnSync(command, args, { cwd, stdio: 'inherit', shell, env: { ...process.env, DATUM_WORKBENCH_URL: url } });
  if (status !== 0) annotateFailure(`${engine}: ${name} failed (exit ${status})`);
  results.push([name, status === 0, since(from)]);
}

for (const { name, command, args, cwd } of steps) step(name, command, args, cwd);

stopServer();

console.log('\n--- Summary');
for (const [name, ok, took] of results) console.log(`${ok ? 'pass' : 'FAIL'}  ${name}  (${took})`);
console.log(`In all: ${since(began)}`);
const failed = results.filter(([, ok]) => !ok).length;
console.log(failed ? `\n${failed} failed` : '\nall passed. Passing does not prove the screens are good: read them.');
process.exit(failed ? 1 : 0);
