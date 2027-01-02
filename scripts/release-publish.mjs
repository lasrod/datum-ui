// Publishes a packed release to npm and GitHub, and resumes one that stopped part way (#379). release.yml runs
// it; the maintainer approves the job first.
//
//   node scripts/release-publish.mjs publish --dir release/0.7.0 --tag v0.7.0 --commit <sha> --repo owner/name
//   node scripts/release-publish.mjs verify --tag v0.7.0 --commit <sha> --repo owner/name
//
// `publish` checks everything before it writes anything: the tarballs against their manifest, the manifest
// against the tagged commit, and what npm and the GitHub release already hold against these bytes. A version that
// is there with the same bytes is left as it is. One with other bytes, or a registry that does not answer, stops
// the run. `verify` reads what npm serves afterwards, in a job that cannot publish.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';

/** The packages, dependencies first. */
export const PACKAGES = ['tokens', 'quantity', 'charts', 'css', 'fonts', 'react'].map((name) => `@assurance-forge/datum-${name}`);
const NPM = 'https://registry.npmjs.org';
const WORKFLOW = '.github/workflows/release.yml';

const hash = (algorithm, bytes, encoding) => createHash(algorithm).update(bytes).digest(encoding);
/** The integrity npm records for a tarball: it is of the bytes uploaded. */
export const integrityOf = (bytes) => `sha512-${hash('sha512', bytes, 'base64')}`;
/** `next` for a version with a suffix, else `latest`. */
export const distTagOf = (version) => (version.includes('-') ? 'next' : 'latest');

/** package.json as a tarball holds it. */
function packedJson(bytes) {
  const tar = gunzipSync(bytes);
  for (let at = 0; at + 512 <= tar.length;) {
    const field = (from, length) => tar.toString('utf8', at + from, at + from + length).replace(/\0.*$/s, '');
    const size = parseInt(field(124, 12).trim() || '0', 8);
    if (field(0, 100) === 'package/package.json') return JSON.parse(tar.toString('utf8', at + 512, at + 512 + size));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  throw new Error('it holds no package/package.json');
}

/** Reads a packed release and checks it whole. Throws with every fault found; returns its packages, in order. */
export function readRelease(dir, { tag, commit }) {
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const faults = [];
  const { version } = manifest;
  if (`v${version}` !== tag) faults.push(`the manifest is of ${version}, and the tag is ${tag}`);
  if (manifest.commit !== commit) faults.push(`the manifest names commit ${manifest.commit}, and ${tag} is ${commit}`);
  if (manifest.dirty !== false) faults.push('it was packed from a tree with changes');
  const named = manifest.packages.map((each) => each.name);
  if ([...named].sort().join() !== [...PACKAGES].sort().join()) faults.push(`the manifest lists ${named.join(', ') || 'no package'}, not the six`);
  const extra = readdirSync(dir).filter((file) => file.endsWith('.tgz') && !manifest.packages.some((each) => each.file === file));
  if (extra.length) faults.push(`not in the manifest: ${extra.join(', ')}`);
  const packages = [];
  for (const each of manifest.packages) {
    try {
      if (each.file !== basename(each.file)) throw new Error('its file is not a plain name');
      const bytes = readFileSync(join(dir, each.file));
      if (bytes.length !== each.bytes || hash('sha256', bytes, 'hex') !== each.sha256) throw new Error('its bytes are not the ones the manifest records');
      const own = packedJson(bytes);
      if (own.name !== each.name || own.version !== version || each.version !== version) throw new Error(`it holds ${own.name}@${own.version}`);
      packages.push({ name: each.name, path: join(dir, each.file), integrity: integrityOf(bytes) });
    } catch (error) {
      faults.push(`${each.file}: ${error.message}`);
    }
  }
  if (faults.length) throw new Error(`The packed release is not what it says:\n- ${faults.join('\n- ')}`);
  packages.sort((a, b) => PACKAGES.indexOf(a.name) - PACKAGES.indexOf(b.name));
  return { version, packages };
}

/**
 * What the registry holds of a package: every version's integrity and tarball address, and its dist-tags. A package
 * it does not know is empty. Any other answer, or none, throws: it must never read as "not published".
 */
export async function registryState(name, { registry = NPM, fetch: get = fetch } = {}) {
  let response;
  try {
    response = await get(`${registry}/${name.replaceAll('/', '%2F')}`, { headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(30_000) });
  } catch (error) {
    throw new Error(`${name}: the registry could not be reached (${error.cause?.code ?? error.message})`);
  }
  if (response.status === 404) return { integrity: {}, tarball: {}, tags: {} };
  if (!response.ok) throw new Error(`${name}: the registry answered ${response.status}`);
  const found = await response.json();
  if (!found.versions || !found['dist-tags']) throw new Error(`${name}: the registry's answer is not a package`);
  const versions = Object.entries(found.versions);
  return {
    integrity: Object.fromEntries(versions.map(([version, each]) => [version, each.dist?.integrity ?? 'none recorded'])),
    tarball: Object.fromEntries(versions.map(([version, each]) => [version, each.dist?.tarball])),
    tags: found['dist-tags'],
  };
}

/**
 * Whether the registry serves a published version's tarball yet. It can show a version some minutes before (#427), and
 * an install then fails. A 404 is "not yet". Other bytes, any other answer, or none, throws.
 */
export async function tarballServed({ name, integrity, tarball }, { fetch: get = fetch } = {}) {
  if (!tarball) return false;
  let response;
  let bytes;
  try {
    response = await get(tarball, { headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(60_000) });
    if (response.ok) bytes = Buffer.from(await response.arrayBuffer());
  } catch (error) {
    throw new Error(`${name}: its tarball could not be reached (${error.cause?.code ?? error.message})`);
  }
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`${name}: the registry answered ${response.status} for its tarball`);
  if (integrityOf(bytes) !== integrity) throw new Error(`${name}: npm serves a tarball with other bytes than the ones published`);
  return true;
}

/** Which of the release's packages npm already has. Throws where it has one with other bytes, or cannot say. */
export async function comparePublished({ version, packages }, options) {
  const states = await Promise.all(packages.map((each) => registryState(each.name, options)));
  const conflicts = packages.filter((each, i) => version in states[i].integrity && states[i].integrity[version] !== each.integrity);
  if (conflicts.length) {
    throw new Error(`npm has ${version} with other bytes, and a version cannot be replaced: ${conflicts.map((each) => each.name).join(', ')}.\n`
      + 'Run the failed jobs again, not all of them, so the same tarballs are used; or release a new version.');
  }
  return packages.map((each, i) => ({ ...each, published: version in states[i].integrity, tarball: states[i].tarball[version], tags: states[i].tags }));
}

/**
 * Which files the GitHub release lacks. Throws where it has one with other bytes. `assets`: name to SHA-256. The
 * attestation is the exception: each run signs again, so its bytes differ, and the one there is of the same tarballs.
 */
export function compareAssets(dir, assets) {
  const files = readdirSync(dir).sort();
  const conflicts = files.filter((file) => !file.endsWith('.intoto.jsonl') && file in assets && assets[file] !== hash('sha256', readFileSync(join(dir, file)), 'hex'));
  if (conflicts.length) throw new Error(`The GitHub release has other bytes, which are left as they are: ${conflicts.join(', ')}.`);
  return files.filter((file) => !(file in assets));
}

/**
 * Publishes what is missing. `npm.publish(path, distTag)` uploads one tarball; `github.assets()` is the release's files
 * by name and SHA-256, or null with no release, and `github.isDraft()` whether it is still a draft. `github.create()`
 * makes a draft, `github.upload(paths)` adds to it and `github.finish()` publishes it: in that order, because GitHub's
 * immutable releases take no file once they are published.
 */
export async function publish({ dir, tag, commit, npm, github, registry, fetch: get, log = console.log, attempts = 60, wait = 15_000 }) {
  const release = readRelease(dir, { tag, commit });
  const { version } = release;
  const distTag = distTagOf(version);
  const compared = await comparePublished(release, { registry, fetch: get });
  compareAssets(dir, (await github.assets()) ?? {});

  for (const each of compared) {
    if (each.published) log(`${each.name}@${version} is on npm with these bytes.`);
    else {
      npm.publish(each.path, distTag);
      log(`${each.name}@${version} published.`);
    }
  }

  // The registry can take some minutes to show what it was given: over two for 0.6.5. It is given fifteen. It can
  // show a version before it serves its tarball, as for 0.6.6 (#427): each is downloaded too, within the same limit.
  let missing = [];
  const downloaded = new Set();
  for (let i = 0; i < attempts; i += 1) {
    if (i) await new Promise((done) => setTimeout(done, wait));
    const now = await comparePublished(release, { registry, fetch: get });
    // One that downloaded with the right bytes is not asked for again.
    const served = await Promise.all(now.map(async (each) => {
      if (each.published && !downloaded.has(each.name) && await tarballServed(each, { fetch: get })) downloaded.add(each.name);
      return downloaded.has(each.name);
    }));
    missing = now.flatMap((each, at) => [
      ...(each.published ? [] : [`${each.name}@${version} is not on npm`]),
      ...(each.published && !served[at] ? [`${each.name}@${version}: npm shows it, and does not serve its tarball`] : []),
      ...(each.tags[distTag] === version ? [] : [`${each.name}: ${distTag} is ${each.tags[distTag] ?? 'not set'}`]),
    ]);
    if (!missing.length) break;
  }
  if (missing.length) throw new Error(`npm does not show and serve the whole release, so the GitHub release is not made:\n- ${missing.join('\n- ')}`);
  log(`All six are on npm as ${distTag}, and their tarballs download.`);

  const assets = await github.assets();
  if (!assets) github.create({ prerelease: distTag === 'next' });
  const lacking = compareAssets(dir, assets ?? {});
  if (lacking.length) github.upload(lacking.map((file) => join(dir, file)));
  if (github.isDraft()) github.finish();
  log(`GitHub release ${tag}: ${lacking.length ? `added ${lacking.join(', ')}` : 'every file was there already'}.`);
}

/** Checks what one package's provenance says: made from this source, at this commit, by the release workflow. */
export function checkProvenance(name, attestations, { version, integrity, tag, commit, repo }) {
  const found = attestations.find((each) => each.predicateType === 'https://slsa.dev/provenance/v1');
  if (!found) throw new Error(`${name}@${version} has no provenance`);
  const statement = JSON.parse(Buffer.from(found.bundle.dsseEnvelope.payload, 'base64').toString('utf8'));
  const { externalParameters, resolvedDependencies } = statement.predicate.buildDefinition;
  const { repository, path, ref } = externalParameters.workflow;
  const wanted = {
    repository: [repository, `https://github.com/${repo}`],
    workflow: [path, WORKFLOW],
    tag: [ref, `refs/tags/${tag}`],
    commit: [resolvedDependencies?.[0]?.digest?.gitCommit, commit],
    bytes: [statement.subject?.[0]?.digest?.sha512, Buffer.from(integrity.replace('sha512-', ''), 'base64').toString('hex')],
  };
  const wrong = Object.entries(wanted).filter(([, [is, want]]) => is !== want);
  if (wrong.length) throw new Error(`${name}@${version}'s provenance is of something else: ${wrong.map(([what, [is, want]]) => `${what} ${is}, not ${want}`).join('; ')}`);
}

/** npm does not serve something yet: worth asking for again, unlike an answer that is wrong. */
class NotServedYet extends Error {}

/** Runs `step` again while npm does not serve what it asks for, up to the limit. Any other failure ends it at once. */
async function onceServed(step, { attempts, wait, log }) {
  for (let i = 1; ; i += 1) {
    try {
      return await step();
    } catch (error) {
      if (!(error instanceof NotServedYet) || i >= attempts) throw error;
      log(`${error.message}. Asking again.`);
      await new Promise((done) => setTimeout(done, wait));
    }
  }
}

/** One package's attestations. A 404 is "not yet"; any other answer but a good one is a failure. */
async function attestationsOf(name, version, { registry, fetch: get }) {
  const response = await get(`${registry}/-/npm/v1/attestations/${name.replaceAll('/', '%2F')}@${version}`, { signal: AbortSignal.timeout(30_000) });
  if (response.status === 404) throw new NotServedYet(`${name}@${version}: npm does not serve its attestations yet`);
  if (!response.ok) throw new Error(`${name}@${version}: npm answered ${response.status} for its attestations`);
  return (await response.json()).attestations;
}

/** npm's own check, in an installed project. Only a 404 for an attestation is "not yet": a bad signature is not. */
function auditSignatures(npm, dir) {
  const { status, output } = npm.audit(dir);
  if (status === 0) return;
  if (/\bE404\b/.test(output) && /\/-\/npm\/v1\/attestations\//.test(output)) throw new NotServedYet('npm audit signatures: npm does not serve an attestation yet');
  throw new Error(`npm audit signatures failed (exit ${status})`);
}

/**
 * What npm serves after publication: installs the six exact versions in an empty project, has npm check their
 * signatures and attestations, and reads what each one's provenance names. Apart from the byte comparison above.
 * npm can serve a version before its attestations, as for 0.6.9: they are given ten minutes.
 */
export async function verifyPublished({ tag, commit, repo, npm, registry = NPM, fetch: get = fetch, log = console.log, attempts = 40, wait = 15_000 }) {
  const version = tag.slice(1);
  const limit = { attempts, wait, log };
  const dir = mkdtempSync(join(tmpdir(), 'datum-published-'));
  try {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ private: true, dependencies: Object.fromEntries(PACKAGES.map((name) => [name, version])) }));
    npm.install(dir);
    const { packages } = JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf8'));
    for (const name of PACKAGES) {
      const installed = packages[`node_modules/${name}`];
      if (installed?.version !== version) throw new Error(`${name} was installed at ${installed?.version}, not ${version}`);
      const attestations = await onceServed(() => attestationsOf(name, version, { registry, fetch: get }), limit);
      checkProvenance(name, attestations, { version, integrity: installed.integrity, tag, commit, repo });
    }
    await onceServed(() => auditSignatures(npm, dir), limit);
    for (const name of PACKAGES) log(`${name}@${version}: signed, with provenance from ${repo} at ${commit.slice(0, 7)}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function run(command, args, cwd, capture = false) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0 && !capture) throw new Error(`${command} ${args[0]} failed (exit ${result.status})`);
  return result;
}

/** The GitHub release, through `gh`. */
const githubRelease = (repo, tag) => ({
  /** From the list, which holds drafts too: GitHub does not find a draft by its tag. */
  find() {
    const { status, stdout, stderr } = run('gh', ['api', '--paginate', '--slurp', `repos/${repo}/releases`], undefined, true);
    if (status !== 0) throw new Error(`GitHub did not say what release ${tag} holds: ${stderr.trim()}`);
    const found = JSON.parse(stdout).flat().filter((each) => each.tag_name === tag);
    if (found.length > 1) throw new Error(`GitHub has ${found.length} releases of ${tag}: delete the draft that is not wanted, and run this again.`);
    return found[0] ?? null;
  },
  isDraft() {
    return this.find()?.draft === true;
  },
  assets() {
    const release = this.find();
    if (!release) return null;
    // One GitHub has no digest of matches nothing, so it stops the run rather than being taken as right.
    return Object.fromEntries(release.assets.map((each) => [each.name, each.digest?.replace('sha256:', '') ?? 'no digest']));
  },
  create: ({ prerelease }) => run('gh', ['release', 'create', tag, '--repo', repo, '--draft', '--verify-tag', '--generate-notes', ...(prerelease ? ['--prerelease'] : [])]),
  // Never --clobber: a file that is there was compared, and is left.
  upload: (paths) => run('gh', ['release', 'upload', tag, '--repo', repo, ...paths]),
  finish: () => run('gh', ['release', 'edit', tag, '--repo', repo, '--draft=false']),
});

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [mode, ...rest] = process.argv.slice(2);
  const args = Object.fromEntries(rest.flatMap((each, i) => (each.startsWith('--') ? [[each.slice(2), rest[i + 1]]] : [])));
  try {
    for (const name of ['tag', 'commit', 'repo', ...(mode === 'publish' ? ['dir'] : [])]) if (!args[name]) throw new Error(`--${name} is missing`);
    if (mode === 'publish') {
      await publish({ ...args, dir: resolve(args.dir), github: githubRelease(args.repo, args.tag),
        npm: { publish: (path, distTag) => run('npm', ['publish', path, '--access', 'public', '--tag', distTag, '--provenance']) } });
    } else if (mode === 'verify') {
      await verifyPublished({ ...args, npm: {
        install: (cwd) => run('npm', ['install', '--ignore-scripts', '--no-fund', '--no-audit', `--registry=${NPM}`], cwd),
        audit(cwd) {
          const { status, stdout, stderr } = run('npm', ['audit', 'signatures', `--registry=${NPM}`], cwd, true);
          const output = `${stdout}${stderr}`;
          console.log(output.trim());
          return { status, output };
        } } });
    }
    else throw new Error('Say publish or verify.');
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
