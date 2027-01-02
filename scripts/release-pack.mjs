// Prepare a release: versioned tarballs and a manifest that ties them to one
// commit, the generated assets and the plugin contract. Nothing is published.
//
//   pnpm release:pack [--allow-dirty]
//
// Writes release/<version>/ (not committed). Refuses a dirty tree unless told otherwise,
// because a manifest that names a commit must describe that commit.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const allowDirty = process.argv.includes('--allow-dirty');
const PACKAGES = ['tokens', 'quantity', 'charts', 'css', 'fonts', 'react'];
const ASSETS = [
  'packages/tokens/dist/datum.css',
  'packages/tokens/dist/tokens.ts',
  'packages/tokens/dist/datum_imgui.h',
  'packages/tokens/dist/contrast-report.json',
  'packages/css/dist/datum-ui.css',
  'packages/fonts/dist/datum-fonts.css',
  'packages/charts/dist/datum-charts.js',
  'packages/quantity/dist/datum-quantity.js',
];
const PLUGIN = 'plugins/datum-ui-experts';

const text = (command, args, cwd = root) => {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', shell: process.platform === 'win32' });
  if (result.status !== 0) {
    console.error(result.stderr || result.stdout);
    process.exit(result.status ?? 1);
  }
  return result.stdout.trim();
};
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

function treeStatus() {
  const status = text('git', ['status', '--porcelain']);
  if (status && !allowDirty) {
    console.error('The working tree is not clean. Commit first, or pass --allow-dirty for a trial pack.');
    console.error(status);
    process.exit(1);
  }
  return status;
}

treeStatus();

const version = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).version;
for (const name of PACKAGES) {
  const own = JSON.parse(readFileSync(resolve(root, 'packages', name, 'package.json'), 'utf8')).version;
  if (own !== version) {
    console.error(`@assurance-forge/datum-${name} is ${own}, the release is ${version}. Versions move in lockstep.`);
    process.exit(1);
  }
}

text('node', ['scripts/build-packages.mjs']);

// The build rewrites committed assets. If they were stale, the tarballs are not this commit.
const dirty = treeStatus();

const out = resolve(root, 'release', version);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// Each is packed from a copy whose manifest already names the version in place of `workspace:*`. pnpm fills those in
// at once and writes them in the order they finish, so the same commit gave other bytes from one run to the next.
const staging = resolve(root, 'release', 'staging');
function staged(name) {
  const dir = resolve(staging, name);
  cpSync(resolve(root, 'packages', name), dir, { recursive: true, filter: (from) => basename(from) !== 'node_modules' });
  const own = JSON.parse(readFileSync(resolve(dir, 'package.json'), 'utf8'));
  for (const [each, range] of Object.entries(own.dependencies ?? {})) if (range === 'workspace:*') own.dependencies[each] = version;
  // Nobody who installs a package uses these, and pnpm leaves them in as it finds them.
  for (const [each, range] of Object.entries(own.devDependencies ?? {})) if (range.startsWith('workspace:')) own.devDependencies[each] = version;
  writeFileSync(resolve(dir, 'package.json'), `${JSON.stringify(own, null, 2)}\n`);
  return dir;
}

rmSync(staging, { recursive: true, force: true });
const packed = PACKAGES.map((name) => {
  text('pnpm', ['pack', '--pack-destination', out], staged(name));
  const file = readdirSync(out).find((entry) => entry.startsWith(`assurance-forge-datum-${name}-`));
  return {
    name: `@assurance-forge/datum-${name}`,
    version,
    file,
    bytes: statSync(resolve(out, file)).size,
    sha256: sha256(resolve(out, file)),
  };
});

rmSync(staging, { recursive: true, force: true });

const pluginDir = resolve(root, PLUGIN);
const walk = (dir) => readdirSync(dir, { withFileTypes: true })
  .flatMap((entry) => (entry.isDirectory() ? walk(resolve(dir, entry.name)) : [resolve(dir, entry.name)]))
  .sort();
const contractHash = createHash('sha256');
for (const file of walk(pluginDir)) {
  contractHash.update(relative(pluginDir, file).replaceAll('\\', '/'));
  contractHash.update(readFileSync(file));
}

const manifest = {
  version,
  commit: text('git', ['rev-parse', 'HEAD']),
  dirty: Boolean(dirty),
  node: process.version,
  pnpm: text('pnpm', ['--version']),
  packages: packed,
  assets: Object.fromEntries(ASSETS.map((file) => [file, sha256(resolve(root, file))])),
  plugin: {
    name: 'datum-ui-experts',
    version: JSON.parse(readFileSync(resolve(pluginDir, '.claude-plugin/plugin.json'), 'utf8')).version,
    sha256: contractHash.digest('hex'),
  },
};
writeFileSync(resolve(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Packed ${packed.length} packages for ${version} at ${manifest.commit.slice(0, 7)}${dirty ? ' (dirty)' : ''}: ${relative(root, out)}`);
