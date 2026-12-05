// Build what a consumer installs: JavaScript and declarations in each package's pkg/.
//
// Inside this workspace packages export their source, so the workbench needs no build
// step. A packed package exports pkg/ instead (publishConfig.exports), so a consumer
// needs no TypeScript transpile and no monorepo. pkg/ is not committed. The framework-free
// bundles in dist/ are, because consumers without a build step read them directly.
//
// See docs/decisions/0013-distribution.md.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packages = resolve(root, 'packages');

function run(command, args, cwd = root) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function clean(name) {
  const dir = resolve(packages, name, 'pkg');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

/** Sibling packages resolve to their built declarations, so nothing else is emitted. */
const built = (names) => Object.fromEntries(names.map((name) => [`@assurance-forge/datum-${name}`, [`../${name}/pkg/index.d.ts`]]));

/** Declarations only: the TypeScript compiler, against one package's sources. */
function declarations(name, entry, rootDir, siblings = []) {
  const dir = resolve(packages, name);
  const config = resolve(dir, 'tsconfig.pkg.json');
  writeFileSync(config, JSON.stringify({
    extends: '../../tsconfig.base.json',
    compilerOptions: {
      noEmit: false, declaration: true, emitDeclarationOnly: true, outDir: 'pkg', rootDir,
      types: [], paths: built(siblings),
    },
    files: [entry],
  }, null, 2));
  try {
    // The compiler is a dev dependency of the packages that have sources.
    run('pnpm', ['--filter', '@assurance-forge/datum-react', 'exec', 'tsc', '-p', config]);
  } finally {
    rmSync(config, { force: true });
  }
}

// --- Generated bundles first: they are committed, and the packed packages ship them.
run('pnpm', ['tokens']);
run('pnpm', ['charts:bundle']);
run('pnpm', ['css:bundle']);
run('pnpm', ['fonts']);

// --- Tokens: dist/tokens.ts becomes JavaScript and a declaration.
clean('tokens');
await build({
  entryPoints: [resolve(packages, 'tokens/dist/tokens.ts')],
  outfile: resolve(packages, 'tokens/pkg/index.js'),
  format: 'esm', target: 'es2022', legalComments: 'none',
});
declarations('tokens', 'dist/tokens.ts', 'dist');
rmSync(resolve(packages, 'tokens/pkg/index.d.ts'), { force: true });
writeFileSync(resolve(packages, 'tokens/pkg/index.d.ts'), readFileSync(resolve(packages, 'tokens/pkg/tokens.d.ts')));
rmSync(resolve(packages, 'tokens/pkg/tokens.d.ts'), { force: true });

// --- Quantity and charts: the bundles are the JavaScript; these are their declarations.
clean('quantity');
declarations('quantity', 'src/index.ts', 'src');
clean('charts');
declarations('charts', 'src/index.ts', 'src', ['quantity']);

// --- React: one client bundle, with its dependencies left to the consumer's installer.
// Every component here holds state or effects, so the whole entry is a client boundary,
// and "use client" is what lets a Next.js server component import it.
clean('react');
const manifest = JSON.parse(readFileSync(resolve(packages, 'react/package.json'), 'utf8'));
await build({
  entryPoints: [resolve(packages, 'react/src/index.ts')],
  outfile: resolve(packages, 'react/pkg/index.js'),
  bundle: true, format: 'esm', target: 'es2022', jsx: 'automatic', legalComments: 'none',
  external: [...Object.keys(manifest.dependencies), ...Object.keys(manifest.peerDependencies), 'react/jsx-runtime'],
  banner: { js: '"use client";' },
});
declarations('react', 'src/index.ts', 'src', ['tokens', 'quantity', 'charts']);

// --- The licence: pack takes a LICENSE from the package's own folder, so each gets the root's.
// The copies are not committed. @assurance-forge/datum-fonts is IBM's faces under the OFL, with its own texts.
for (const name of ['tokens', 'quantity', 'charts', 'css', 'react']) {
  writeFileSync(resolve(packages, name, 'LICENSE'), readFileSync(resolve(root, 'LICENSE')));
}

for (const name of ['tokens', 'quantity', 'charts', 'react']) {
  if (!existsSync(resolve(packages, name, 'pkg/index.d.ts'))) {
    console.error(`@assurance-forge/datum-${name} has no declarations.`);
    process.exit(1);
  }
}
console.log('Built pkg/ for tokens, quantity, charts and react.');
