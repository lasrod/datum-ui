// Prove that the release artifacts work with no monorepo behind them. Installs the
// tarballs in isolated directories outside this repository, then builds real consumers:
//
//   vite     pnpm, Vite, React 19, strict TypeScript: Simulation Studio's shape
//   next     npm, Next.js 15, a server component: the Translation Lab's shape
//   vanilla  no installer and no build: the geodata viewer's shape
//
// Vite's and vanilla's are then opened in Chromium with product layouts in them (scripts/consumer, decisions/0091).
//
//   pnpm release:verify [--keep] [--only vite,next,vanilla]
//
// Needs network access for third-party packages. Nothing here is published.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkLayouts } from './consumer/layouts.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const version = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).version;
const release = resolve(root, 'release', version);
const keep = process.argv.includes('--keep');
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : ['vite', 'next', 'vanilla'];
const NAMES = ['tokens', 'quantity', 'charts', 'css', 'fonts', 'react'];

if (!existsSync(resolve(release, 'manifest.json'))) {
  console.error(`No release at ${release}. Run pnpm release:pack first.`);
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(resolve(release, 'manifest.json'), 'utf8'));
console.log(`Verifying ${version} from ${manifest.commit.slice(0, 7)}${manifest.dirty ? ' (dirty)' : ''}`);

// The folder's full name: GitHub's is short (RUNNER~1), and Vite 6 reads a file by either name, by when Windows answers
// `net use`. React by two names is two Reacts, and hooks fail.
const base = realpathSync.native(mkdtempSync(join(tmpdir(), 'datum-consumer-')));
if (base.startsWith(root)) throw new Error('The consumer must be outside the repository.');
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failed += 1;
};

function run(command, args, cwd) {
  const clean = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(npm_|PNPM_|NODE_PATH$)/i.test(key)));
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', shell: process.platform === 'win32', env: { ...clean, CI: '1', NEXT_TELEMETRY_DISABLED: '1' } });
  if (result.status !== 0) console.error(`${command} ${args.join(' ')}\n${result.stdout}\n${result.stderr}`);
  return result.status === 0;
}

const tarball = (name) => `assurance-forge-datum-${name}-${version}.tgz`;
function vendor(dir) {
  mkdirSync(join(dir, 'vendor'), { recursive: true });
  for (const name of NAMES) cpSync(resolve(release, tarball(name)), join(dir, 'vendor', tarball(name)));
}
const fileSpecs = () => Object.fromEntries(NAMES.map((name) => [`@assurance-forge/datum-${name}`, `file:vendor/${tarball(name)}`]));
const write = (dir, file, text) => {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), text);
};

/** Every installed DATUM package is a real copy under the consumer, from the release. */
function checkIsolation(dir, label) {
  const require = createRequire(join(dir, 'package.json'));
  for (const name of NAMES) {
    const file = realpathSync(dirname(require.resolve(`@assurance-forge/datum-${name}/package.json`)));
    const own = JSON.parse(readFileSync(join(file, 'package.json'), 'utf8'));
    check(`${label}: @assurance-forge/datum-${name} resolves inside the consumer, at ${version}`, file.startsWith(realpathSync(dir)) && !file.startsWith(root) && own.version === version, file.slice(realpathSync(dir).length));
    const licensed = name === 'fonts'
      ? own.license === 'OFL-1.1' && existsSync(join(file, 'dist/LICENSE-ibm-plex-sans.txt'))
      : own.license === 'Apache-2.0' && existsSync(join(file, 'LICENSE')) && readFileSync(join(file, 'LICENSE'), 'utf8').trimStart().startsWith('Apache License');
    check(`${label}: @assurance-forge/datum-${name} carries its licence`, licensed, own.license);
  }
  for (const lock of ['pnpm-lock.yaml', 'package-lock.json']) {
    const path = join(dir, lock);
    if (existsSync(path)) check(`${label}: the lockfile has no path into a monorepo`, !/datum-ui[\\/]packages|link:/.test(readFileSync(path, 'utf8')));
  }
}

const layouts = resolve(root, 'scripts/consumer/layouts');
const revision = `DATUM ${version} from ${manifest.commit.slice(0, 7)}${manifest.dirty ? ' (dirty)' : ''}`;
const { chromium } = createRequire(resolve(root, 'apps/workbench/package.json'))('playwright');

/** Serves `dir` while `use` runs, with the address and a browser. */
async function withPage(dir, use) {
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
  const server = createServer((request, response) => {
    const path = new URL(request.url, 'http://x').pathname;
    const file = join(dir, path === '/' ? 'index.html' : path);
    if (path === '/favicon.ico') { response.writeHead(204).end(); return; }
    if (!existsSync(file)) { response.writeHead(404).end(); return; }
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'text/plain' }).end(readFileSync(file));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const browser = await chromium.launch();
  try {
    await use(`http://127.0.0.1:${server.address().port}`, browser);
  } finally {
    await browser.close();
    server.close();
  }
}

const SOURCE = `import { useState } from 'react';
import { Button, ChartGroup, CommitBar, DatumRoot, Panel, PropertyGrid, PropertyRow, QuantityField, QuantityRow, ReferenceLink, Subject, TimeSeriesChart, type QuantityDef } from '@assurance-forge/datum-react';
import { formatQuantity, parseQuantity, stepQuantity } from '@assurance-forge/datum-quantity';
import { createTimeSeriesChart, type ReferenceKind } from '@assurance-forge/datum-charts';
import { cssVar, palettes, themes, type SemanticToken } from '@assurance-forge/datum-tokens';

const def: QuantityDef = { unit: 'm', displayDecimals: 3, min: -6, max: 6, step: 0.1 };
const kind: ReferenceKind = 'limit';
const token: SemanticToken = 'surface.panel';

export function Inspector() {
  const [draft, setDraft] = useState<string | undefined>();
  const parsed = parseQuantity('-1.250', def);
  return (
    <DatumRoot theme="dark" palette="blue" density="compact">
      <Panel title={<Subject name="Ego vehicle" kind="Vehicle" />} footer={<CommitBar note="No changes" applyLabel="Apply" revertLabel="Revert" canApply={false} canRevert={false} onApply={() => {}} onRevert={() => {}} />}>
        <PropertyGrid>
          <PropertyRow label="Road" value={<ReferenceLink onClick={() => {}}>road_0412</ReferenceLink>} />
          <QuantityRow label="Observed" def={def} value={parsed.kind === 'value' ? parsed.value : null} />
          <PropertyRow label="Start"><QuantityField label="Start" hideLabel def={def} value={-1.25} draft={draft} onDraftChange={setDraft} /></PropertyRow>
        </PropertyGrid>
        <ChartGroup>
          <TimeSeriesChart title="Speed" unit="km/h" series={[{ label: 'Ego' }]} references={[{ value: 60, label: 'Limit', kind }]} />
        </ChartGroup>
        <Button>{formatQuantity(1204.375, def)} {stepQuantity('1', 1, def)} {themes.dark[token]} {palettes.blue.dark[token]} {cssVar(token)} {typeof createTimeSeriesChart}</Button>
      </Panel>
    </DatumRoot>
  );
}
`;

const CSS = `@layer legacy, datum.tokens, datum.base, datum.components, app;
@import "@assurance-forge/datum-fonts";
@import "@assurance-forge/datum-css";
`;

async function verifyVite() {
  const dir = join(base, 'vite');
  mkdirSync(dir, { recursive: true });
  vendor(dir);
  write(dir, 'package.json', JSON.stringify({
    name: 'consumer-vite', private: true, type: 'module',
    dependencies: { ...fileSpecs(), react: '^19.1.0', 'react-dom': '^19.1.0' },
    devDependencies: { '@types/react': '^19.1.0', '@types/react-dom': '^19.1.0', '@vitejs/plugin-react': '^4.5.2', typescript: '~5.8.3', vite: '^6.3.5' },
    // A tarball's own dependencies name versions no registry has; this is the one
    // extra step pnpm needs (docs/integration.md).
    pnpm: { overrides: fileSpecs() },
  }, null, 2));
  write(dir, 'pnpm-workspace.yaml', 'packages: []\n');
  write(dir, 'tsconfig.json', JSON.stringify({
    compilerOptions: { target: 'ES2022', lib: ['ES2022', 'DOM', 'DOM.Iterable'], module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', strict: true, noEmit: true, verbatimModuleSyntax: true, skipLibCheck: false, types: [] },
    include: ['src'],
  }, null, 2));
  write(dir, 'index.html', '<!doctype html><div id="root"></div><script type="module" src="/src/main.tsx"></script>');
  write(dir, 'layouts.html', '<!doctype html><html lang="en"><meta charset="utf-8"><title>Product layouts</title><div id="root"></div><script type="module" src="/src/layouts.tsx"></script></html>');
  write(dir, 'vite.config.js', "export default { build: { rollupOptions: { input: ['index.html', 'layouts.html'] } } };\n");
  for (const file of ['examples.tsx', 'layouts.tsx', 'product.css']) cpSync(join(layouts, file), join(dir, 'src', file));
  write(dir, 'src/Inspector.tsx', SOURCE);
  write(dir, 'src/app.css', CSS);
  write(dir, 'src/css.d.ts', "declare module '*.css';\n");
  write(dir, 'src/main.tsx', `import { createRoot } from 'react-dom/client';
import './app.css';
import { Inspector } from './Inspector';
createRoot(document.getElementById('root')!).render(<Inspector />);
`);
  check('vite: installs from the tarballs alone', run('pnpm', ['install', '--ignore-workspace'], dir));
  checkIsolation(dir, 'vite');
  check('vite: strict TypeScript accepts the published declarations', run('pnpm', ['exec', 'tsc', '--noEmit'], dir));
  check('vite: builds', run('pnpm', ['exec', 'vite', 'build'], dir));
  const css = readdirSync(join(dir, 'dist/assets')).filter((file) => file.endsWith('.css'));
  check('vite: the DATUM CSS reached the bundle', css.some((file) => readFileSync(join(dir, 'dist/assets', file), 'utf8').includes('datum-quantity')));
  const assets = readdirSync(join(dir, 'dist/assets'));
  const woff2 = assets.filter((file) => file.endsWith('.woff2')).length;
  check('vite: the fonts reached the bundle, as woff2 only', woff2 > 300 && !assets.some((file) => file.endsWith('.woff')), `${woff2} woff2`);
  // The measured faces are not imported by the interface stylesheet, so they cost a bundle
  // nothing until a product asks for them, by path (decisions/0021).
  check('vite: the measured faces stay out of a bundle that does not ask for them', !assets.some((file) => file.endsWith('.ttf')));
  const consumer = createRequire(join(dir, 'package.json'));
  const measured = ['measured.css', 'measured/IBMPlexSans-Regular.ttf', 'measured/IBMPlexSansJP-SemiBold.ttf', 'measured/IBMPlexMono-Regular.ttf']
    .map((path) => { try { return realpathSync(consumer.resolve(`@assurance-forge/datum-fonts/${path}`)); } catch { return null; } });
  check('vite: the measured faces resolve by package path', measured.every((file) => file && !file.startsWith(root)));
  await withPage(join(dir, 'dist'), (address, browser) => checkLayouts({ browser, consumer: 'vite', url: (id) => `${address}/layouts.html?example=${id}`, revision, check }));
}

function verifyNext() {
  const dir = join(base, 'next');
  mkdirSync(dir, { recursive: true });
  vendor(dir);
  write(dir, 'package.json', JSON.stringify({
    name: 'consumer-next', private: true,
    dependencies: { ...fileSpecs(), next: '^15.1.6', react: '^19.0.0', 'react-dom': '^19.0.0' },
    devDependencies: { '@types/node': '^22.0.0', '@types/react': '^19.1.0', '@types/react-dom': '^19.1.0', typescript: '~5.8.3' },
  }, null, 2));
  write(dir, 'tsconfig.json', JSON.stringify({
    compilerOptions: { target: 'ES2022', lib: ['dom', 'dom.iterable', 'ES2022'], allowJs: true, skipLibCheck: true, strict: true, noEmit: true, esModuleInterop: true, module: 'esnext', moduleResolution: 'bundler', resolveJsonModule: true, isolatedModules: true, jsx: 'preserve', incremental: true, plugins: [{ name: 'next' }] },
    include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'], exclude: ['node_modules'],
  }, null, 2));
  write(dir, 'app/globals.css', CSS);
  write(dir, 'app/layout.tsx', `import './globals.css';
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
`);
  // A server component that imports client components directly, with no wrapper: this
  // is what "use client" on the bundle is for.
  write(dir, 'app/page.tsx', `import { Button, DatumRoot, Panel, PropertyGrid, QuantityRow, Subject } from '@assurance-forge/datum-react';
export default function Page() {
  return (
    <DatumRoot theme="light" density="comfortable">
      <Panel title={<Subject name="Segment 12" kind="Segment" />}>
        <PropertyGrid><QuantityRow label="Speed" def={{ unit: 'km/h', displayDecimals: 1 }} value={42.3} /></PropertyGrid>
        <Button>Server rendered</Button>
      </Panel>
    </DatumRoot>
  );
}
`);
  write(dir, 'app/client/page.tsx', `'use client';
${SOURCE.replace('export function Inspector', 'export default function Inspector')}`);
  check('next: installs from the tarballs alone', run('npm', ['install', '--no-audit', '--no-fund', '--no-workspaces'], dir));
  checkIsolation(dir, 'next');
  check('next: a server component and a client page build, with no transpilePackages', run('npx', ['next', 'build'], dir));
  const html = join(dir, '.next/server/app/index.html');
  check('next: the server component was prerendered with its value', existsSync(html) && readFileSync(html, 'utf8').includes('42.3'));
}

async function verifyVanilla() {
  const dir = join(base, 'vanilla');
  mkdirSync(dir, { recursive: true });
  for (const name of ['css', 'fonts', 'charts', 'quantity']) {
    mkdirSync(join(dir, name), { recursive: true });
    cpSync(resolve(release, tarball(name)), join(dir, tarball(name)));
    // Relative paths: GNU tar reads "C:" as a remote host, and Windows' own tar has no flag for it.
    check(`vanilla: unpacks ${name}`, run('tar', ['-xzf', tarball(name), '-C', name], dir));
  }
  write(dir, 'index.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>consumer</title><link rel="stylesheet" href="fonts/package/dist/datum-fonts.css"><link rel="stylesheet" href="fonts/package/dist/measured.css"><link rel="stylesheet" href="css/package/dist/datum-ui.css"></head>
<body data-datum data-datum-theme="dark" data-datum-density="compact">
<dl class="datum-property-grid"><div class="datum-property-row"><dt><label for="v">Altitude</label></dt><dd><div class="datum-quantity-cell"><div class="datum-quantity" data-editable><input id="v" class="datum-quantity-input" aria-describedby="u"><span id="u" class="datum-quantity-unit">m</span></div></div></dd></div></dl>
<div class="datum-chart-plot" id="plot" style="--datum-chart-height: 5rem"></div>
<script type="module">
import { createTimeSeriesChart } from './charts/package/dist/datum-charts.js';
import { bindQuantityInput } from './quantity/package/dist/datum-quantity.js';
bindQuantityInput(document.getElementById('v'), { def: { unit: 'm', displayDecimals: 0, step: 10 }, value: 1240, onCommit: () => {} });
const chart = createTimeSeriesChart(document.getElementById('plot'), { label: 'Frame time', series: [{ label: 'Frame' }] });
chart.push(0, [1]);
window.ready = true;
</script></body></html>`);
  for (const file of ['plain.html', 'product.css']) cpSync(join(layouts, file), join(dir, file));
  await withPage(dir, async (address, browser) => {
    await checkVanilla(address, browser);
    await checkLayouts({ browser, consumer: 'vanilla', url: (id) => `${address}/plain.html?example=${id}`, revision, check });
  });
}

async function checkVanilla(address, browser) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(`${address}/`);
  await page.waitForFunction(() => window.ready === true, undefined, { timeout: 10000 }).catch(() => {});
  check('vanilla: the bundles load with no build step', errors.length === 0, errors.join('; '));
  const field = page.getByRole('spinbutton', { name: 'Altitude' });
  check('vanilla: a plain input gets the quantity rules', (await field.inputValue()) === '1 240', await field.inputValue());
  await field.focus();
  await page.keyboard.press('ArrowUp');
  check('vanilla: stepping works', (await field.inputValue()) === '1250');
  const faces = await page.evaluate(async () => {
    await document.fonts.load('600 16px "IBM Plex Sans"');
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`);
  });
  check('vanilla: the fonts load from the unpacked package', faces.some((f) => f.includes('IBM Plex Sans') && f.endsWith('600')), [...new Set(faces)].join(', '));
  // A canvas measures with the whole faces: Plex Sans JP's Latin is about 5% wider than Plex
  // Sans's, so each family is told apart by width, and Japanese falls through to the JP face.
  const widths = await page.evaluate(async () => {
    const stack = "'DATUM Measured Sans', 'DATUM Measured Sans JP'";
    for (const w of [400, 600]) await Promise.all([document.fonts.load(`${w} 16px 'DATUM Measured Sans'`), document.fonts.load(`${w} 16px 'DATUM Measured Sans JP'`, '安全')]);
    await document.fonts.load("400 16px 'DATUM Measured Mono'");
    const mono = "'DATUM Measured Mono', 'DATUM Measured Sans', 'DATUM Measured Sans JP'";
    const ctx = document.createElement('canvas').getContext('2d');
    const measure = (font, text) => { ctx.font = font; return ctx.measureText(text).width; };
    return {
      loaded: [...document.fonts].filter((f) => f.status === 'loaded' && f.family.includes('Measured')).length,
      sans: measure("400 100px 'DATUM Measured Sans', monospace", 'Hypothesis'),
      jp: measure("400 100px 'DATUM Measured Sans JP', monospace", 'Hypothesis'),
      stackLatin: measure(`400 100px ${stack}`, 'Hypothesis'),
      stackKanji: measure(`400 100px ${stack}`, '安全性'),
      jpKanji: measure("400 100px 'DATUM Measured Sans JP', monospace", '安全性'),
      semibold: measure(`600 100px ${stack}`, 'Hypothesis'),
      // Plex Mono's advance is 600 units in 1000 for every glyph, so 100px text is 60px a character.
      mono: measure("400 100px 'DATUM Measured Mono', serif", 'G1.il'),
      // Two characters from Plex Mono, then one it lacks.
      monoMixed: measure(`400 100px ${mono}`, 'G1安'),
      jpOne: measure("400 100px 'DATUM Measured Sans JP', monospace", '安'),
    };
  });
  const ratio = widths.jp / widths.sans;
  check('vanilla: the measured faces load', widths.loaded === 5, `${widths.loaded} of 5`);
  check('vanilla: a canvas measures Latin with the measured Plex Sans', widths.stackLatin === widths.sans && ratio > 1.03 && ratio < 1.07, `Plex Sans JP's Latin is ${ratio.toFixed(3)}× as wide`);
  check('vanilla: a canvas measures Japanese with the measured Plex Sans JP', widths.stackKanji === widths.jpKanji && widths.jpKanji > 0);
  check('vanilla: the measured semibold is its own face', widths.semibold > widths.sans);
  check('vanilla: a canvas measures an identifier with the measured Plex Mono', Math.abs(widths.mono - 300) < 0.01, `${widths.mono}px for five characters at 100px`);
  check('vanilla: in an identifier, Plex Mono draws what it has and the measured Plex Sans JP the rest', widths.jpOne > 0 && Math.abs(widths.monoMixed - 120 - widths.jpOne) < 0.01, `${widths.monoMixed}px, of which the kanji is ${widths.jpOne}px`);
  await page.close();
}

if (only.includes('vite')) await verifyVite();
if (only.includes('next')) verifyNext();
if (only.includes('vanilla')) await verifyVanilla();

if (keep) console.log(`Kept ${base}`);
else rmSync(base, { recursive: true, force: true, maxRetries: 5 });
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
