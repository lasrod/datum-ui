// The release script against a registry and a GitHub release made here (#379): nothing is written outside this
// machine. Run by `pnpm scripts:test`.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { PACKAGES, checkProvenance, distTagOf, integrityOf, publish, readRelease, verifyPublished } from './release-publish.mjs';

const COMMIT = 'a'.repeat(40);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

function tarball(name, version, extra = '') {
  const body = Buffer.from(JSON.stringify({ name, version, extra }));
  const header = Buffer.alloc(512);
  header.write('package/package.json', 0);
  header.write(body.length.toString(8).padStart(11, '0'), 124);
  return gzipSync(Buffer.concat([header, body, Buffer.alloc(512 - (body.length % 512) + 1024)]));
}

let dir;
let server;
let world;
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'datum-release-test-'));
  // `tarballs`: the bytes served, by file. `notYet`: how many times each tarball is still answered with 404.
  world = { npm: {}, tarballs: {}, notYet: 0, asked: {}, github: null, draft: false, status: 200, published: [], uploaded: [] };
  server = createServer((request, response) => {
    if (world.status !== 200) return response.writeHead(world.status).end('{}');
    if (request.url.startsWith('/tarballs/')) {
      const file = request.url.slice('/tarballs/'.length);
      world.asked[file] = (world.asked[file] ?? 0) + 1;
      if (!world.tarballs[file] || world.asked[file] <= world.notYet) return response.writeHead(404).end('{}');
      return response.end(world.tarballs[file]);
    }
    const held = world.npm[decodeURIComponent(request.url.slice(1))];
    if (!held) return response.writeHead(404).end('{}');
    const tarball = (v) => `http://127.0.0.1:${server.address().port}/tarballs/${held.files?.[v]}`;
    return response.end(JSON.stringify({ versions: Object.fromEntries(Object.entries(held.versions).map(([v, integrity]) => [v, { dist: { integrity, tarball: tarball(v) } }])), 'dist-tags': held.tags }));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
});
afterEach(async () => {
  await new Promise((done) => server.close(done));
  rmSync(dir, { recursive: true, force: true });
});

function pack(version = '1.2.3', changes = {}) {
  const packages = PACKAGES.map((name) => {
    const file = `${name.slice(1).replace('/', '-')}-${version}.tgz`;
    const bytes = tarball(name, version);
    writeFileSync(join(dir, file), bytes);
    return { name, version, file, bytes: bytes.length, sha256: sha256(bytes) };
  });
  writeFileSync(join(dir, 'datum-ui.cdx.json'), '{}');
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ version, commit: COMMIT, dirty: false, packages, ...changes }));
  return packages;
}
const put = (path, tag, version = '1.2.3') => {
  const name = PACKAGES.find((each) => basename(path).startsWith(`${each.slice(1).replace('/', '-')}-`));
  const held = (world.npm[name] ??= { versions: {}, files: {}, tags: {} });
  held.versions[version] = integrityOf(readFileSync(path));
  held.files[version] = basename(path);
  world.tarballs[basename(path)] = readFileSync(path);
  held.tags[tag] = version;
  return name;
};
const go = (options = {}) => publish({
  dir, tag: 'v1.2.3', commit: COMMIT, registry: `http://127.0.0.1:${server.address().port}`, log: () => {}, attempts: 2, wait: 1,
  npm: { publish: (path, tag) => world.published.push(put(path, tag)) },
  github: {
    assets: () => world.github,
    create: (how) => { world.created = how; world.github = {}; world.draft = true; },
    isDraft: () => world.draft,
    finish: () => { world.finishedWith = Object.keys(world.github); world.draft = false; },
    upload: (paths) => paths.forEach((path) => { world.uploaded.push(basename(path)); world.github[basename(path)] = sha256(readFileSync(path)); }),
  },
  ...options,
});
const nothingWritten = () => assert.deepEqual([world.published, world.uploaded, world.created], [[], [], undefined]);

test('nothing published yet: all six go up, dependencies first, then the GitHub release', async () => {
  pack();
  await go();
  assert.deepEqual(world.published, PACKAGES);
  assert.deepEqual(world.uploaded.sort(), readdirSync(dir).sort());
  assert.deepEqual(world.created, { prerelease: false });
  // Published with every file already there: GitHub's immutable releases take none afterwards.
  assert.deepEqual(world.finishedWith.sort(), readdirSync(dir).sort());
  assert.equal(world.draft, false);
});

test('all published with the same bytes: nothing is written again', async () => {
  const packages = pack();
  for (const each of packages) put(join(dir, each.file), 'latest');
  world.github = Object.fromEntries(readdirSync(dir).map((file) => [file, sha256(readFileSync(join(dir, file)))]));
  await go();
  nothingWritten();
});

test('stopped part way: only what is missing goes up', async () => {
  const packages = pack();
  for (const each of packages.slice(0, 2)) put(join(dir, each.file), 'latest');
  world.github = { 'manifest.json': sha256(readFileSync(join(dir, 'manifest.json'))) };
  await go();
  assert.deepEqual(world.published, PACKAGES.slice(2));
  assert.ok(!world.uploaded.includes('manifest.json') && world.uploaded.length === 7);
  assert.equal(world.created, undefined);
});

test('stopped with every file up and the release still a draft: it is published', async () => {
  const packages = pack();
  for (const each of packages) put(join(dir, each.file), 'latest');
  world.github = Object.fromEntries(readdirSync(dir).map((file) => [file, sha256(readFileSync(join(dir, file)))]));
  world.draft = true;
  await go();
  nothingWritten();
  assert.equal(world.draft, false);
});

test('run again: the attestation there is left, though this run signed another', async () => {
  const packages = pack();
  for (const each of packages) put(join(dir, each.file), 'latest');
  writeFileSync(join(dir, 'datum-ui.intoto.jsonl'), '{"signed":"again"}');
  world.github = Object.fromEntries(readdirSync(dir).map((file) => [file, sha256(readFileSync(join(dir, file)))]));
  world.github['datum-ui.intoto.jsonl'] = sha256(Buffer.from('{"signed":"first"}'));
  await go();
  nothingWritten();
});

test('npm has one of them with other bytes: it stops before anything is published', async () => {
  pack();
  world.npm[PACKAGES[5]] = { versions: { '1.2.3': integrityOf(Buffer.from('other')) }, tags: { latest: '1.2.3' } };
  await assert.rejects(go(), /other bytes.*datum-react/s);
  nothingWritten();
});

test('the GitHub release has a file with other bytes: it stops before anything is published', async () => {
  pack();
  world.github = { 'manifest.json': 'no digest' };
  await assert.rejects(go(), /manifest\.json/);
  nothingWritten();
});

test('the registry fails or is offline: that is never taken for "not published"', async () => {
  pack();
  world.status = 503;
  await assert.rejects(go(), /answered 503/);
  await assert.rejects(go({ registry: 'http://127.0.0.1:1' }), /could not be reached/);
  nothingWritten();
});

test('npm shows what it was given only after a while: the release waits for it, and publishes nothing twice', async () => {
  pack();
  const publishLate = (path, tag) => { world.published.push(basename(path)); setTimeout(() => put(path, tag), 60); };
  await go({ npm: { publish: publishLate }, attempts: 100, wait: 10 });
  assert.equal(world.published.length, 6);
  assert.notEqual(world.created, undefined);
});

test('npm shows a version before it serves its tarball: the release waits until each one downloads (#427)', async () => {
  pack();
  world.notYet = 2;
  await go({ attempts: 3 });
  assert.deepEqual(Object.values(world.asked), [3, 3, 3, 3, 3, 3]);
  assert.notEqual(world.created, undefined);
});

test('a tarball that downloaded is not asked for again while another is waited for', async () => {
  const [tokens] = pack();
  world.notYet = 2;
  world.asked[tokens.file] = 2;
  await go({ attempts: 3 });
  assert.deepEqual(Object.values(world.asked).sort(), [3, 3, 3, 3, 3, 3]);
  assert.equal(world.asked[tokens.file], 3);
});

test('a tarball that is still not served at the limit stops the GitHub release', async () => {
  pack();
  world.notYet = 2;
  await assert.rejects(go({ attempts: 2 }), /datum-tokens@1\.2\.3: npm shows it, and does not serve its tarball/);
  assert.equal(world.created, undefined);
  // The packages are out: a second run publishes nothing again, and finishes.
  await go();
  assert.equal(world.published.length, 6);
  assert.notEqual(world.created, undefined);
});

test('a tarball served with other bytes stops the GitHub release', async () => {
  const [tokens] = pack();
  await assert.rejects(go({ npm: { publish: (path, tag) => { world.published.push(put(path, tag)); world.tarballs[tokens.file] = tarball(PACKAGES[0], '1.2.3', 'changed'); } } }), /serves a tarball with other bytes/);
  assert.equal(world.created, undefined);
});

test('a dist-tag that names another version stops the GitHub release', async () => {
  pack();
  await assert.rejects(go({ npm: { publish: (path) => world.published.push(put(path, 'other')) } }), /latest is not set/);
  assert.equal(world.created, undefined);
});

test('a publish that fails stops there, and a second run finishes it', async () => {
  pack();
  let left = 3;
  const failing = { publish: (path, tag) => { if (left-- === 0) throw new Error('npm publish failed'); world.published.push(put(path, tag)); } };
  await assert.rejects(go({ npm: failing }), /npm publish failed/);
  assert.equal(world.created, undefined);
  await go();
  assert.deepEqual(world.published, PACKAGES);
});

test('the packed release is checked against its manifest, the tag and the commit', () => {
  const at = { tag: 'v1.2.3', commit: COMMIT };
  const packages = pack();
  assert.deepEqual(readRelease(dir, at).packages.map((each) => each.name), PACKAGES);
  assert.throws(() => readRelease(dir, { ...at, tag: 'v1.2.4' }), /the tag is v1\.2\.4/);
  assert.throws(() => readRelease(dir, { ...at, commit: 'b'.repeat(40) }), /names commit/);
  pack('1.2.3', { dirty: true });
  assert.throws(() => readRelease(dir, at), /tree with changes/);
  pack('1.2.3', { packages: packages.slice(1) });
  assert.throws(() => readRelease(dir, at), /not the six[\s\S]*not in the manifest: .*tokens/);
  pack();
  writeFileSync(join(dir, packages[0].file), tarball(PACKAGES[0], '1.2.3', 'changed'));
  assert.throws(() => readRelease(dir, at), /tokens.*not the ones the manifest records/);
});

test('a version with a suffix goes out as next', () => {
  assert.deepEqual(['1.0.0', '1.0.0-rc.1'].map(distTagOf), ['latest', 'next']);
});

test('provenance names the repository, the workflow, the tag, the commit and the bytes', () => {
  const bytes = Buffer.from('tarball');
  const about = { version: '1.2.3', integrity: integrityOf(bytes), tag: 'v1.2.3', commit: COMMIT, repo: 'owner/name' };
  const attest = (workflow = {}, commit = COMMIT) => [{ predicateType: 'https://slsa.dev/provenance/v1', bundle: { dsseEnvelope: { payload: Buffer.from(JSON.stringify({
    subject: [{ digest: { sha512: createHash('sha512').update(bytes).digest('hex') } }],
    predicate: { buildDefinition: { externalParameters: { workflow: { repository: 'https://github.com/owner/name', path: '.github/workflows/release.yml', ref: 'refs/tags/v1.2.3', ...workflow } },
      resolvedDependencies: [{ digest: { gitCommit: commit } }] } },
  })).toString('base64') } } }];
  checkProvenance('x', attest(), about);
  assert.throws(() => checkProvenance('x', [], about), /no provenance/);
  assert.throws(() => checkProvenance('x', attest({ repository: 'https://github.com/other/name' }), about), /repository/);
  assert.throws(() => checkProvenance('x', attest({}, 'b'.repeat(40)), about), /commit/);
  assert.throws(() => checkProvenance('x', attest(), { ...about, integrity: integrityOf(Buffer.from('other')) }), /bytes/);
});

// What `verify` sees: a registry that answers 404 for each package's attestations `late` times, and npm's own check,
// which gives each of `audits` in turn. `tamper` changes the commit that one package's provenance names.
async function verifyWith({ late = 0, audits = [{ status: 0, output: '' }], tamper, status = 200, attempts = 4 } = {}) {
  const bytes = Buffer.from('tarball');
  const asked = {};
  const said = { installs: 0, audits: 0, asked, log: [] };
  const get = async (url) => {
    const name = PACKAGES.find((each) => url.endsWith(`/-/npm/v1/attestations/${each.replaceAll('/', '%2F')}@1.2.3`));
    asked[name] = (asked[name] ?? 0) + 1;
    if (status !== 200) return new Response('{}', { status });
    if (asked[name] <= late) return new Response('{}', { status: 404 });
    const payload = { subject: [{ digest: { sha512: createHash('sha512').update(bytes).digest('hex') } }],
      predicate: { buildDefinition: { externalParameters: { workflow: { repository: 'https://github.com/owner/name', path: '.github/workflows/release.yml', ref: 'refs/tags/v1.2.3' } },
        resolvedDependencies: [{ digest: { gitCommit: name === tamper ? 'b'.repeat(40) : COMMIT } }] } } };
    return Response.json({ attestations: [{ predicateType: 'https://slsa.dev/provenance/v1', bundle: { dsseEnvelope: { payload: Buffer.from(JSON.stringify(payload)).toString('base64') } } }] });
  };
  const npm = {
    install(cwd) {
      said.installs += 1;
      writeFileSync(join(cwd, 'package-lock.json'), JSON.stringify({ packages: Object.fromEntries(PACKAGES.map((name) => [`node_modules/${name}`, { version: '1.2.3', integrity: integrityOf(bytes) }])) }));
    },
    audit: () => audits[Math.min(said.audits++, audits.length - 1)],
  };
  said.error = await verifyPublished({ tag: 'v1.2.3', commit: COMMIT, repo: 'owner/name', npm, registry: 'https://registry.test', fetch: get, log: (line) => said.log.push(line), attempts, wait: 1 })
    .then(() => null, (error) => error.message);
  return said;
}
const AUDIT_404 = { status: 1, output: 'npm error code E404\nnpm error 404 Not Found - GET https://registry.npmjs.org/-/npm/v1/attestations/@assurance-forge%2fdatum-react@1.2.3 - Not found' };

test('what npm serves is checked once when it is all there', async () => {
  const said = await verifyWith();
  assert.equal(said.error, null);
  assert.deepEqual([said.installs, said.audits, Object.values(said.asked)], [1, 1, [1, 1, 1, 1, 1, 1]]);
});

test('npm serves the attestations only after a while: the check waits for them', async () => {
  const said = await verifyWith({ late: 2 });
  assert.equal(said.error, null);
  assert.deepEqual(Object.values(said.asked), [3, 3, 3, 3, 3, 3]);
});

test('npm\'s own check finds an attestation missing, as for 0.6.9: it is asked again', async () => {
  const said = await verifyWith({ audits: [AUDIT_404, AUDIT_404, { status: 0, output: '' }] });
  assert.deepEqual([said.error, said.audits], [null, 3]);
});

test('attestations that never come fail at the limit', async () => {
  assert.match((await verifyWith({ late: 99 })).error, /does not serve its attestations yet/);
  const said = await verifyWith({ audits: [AUDIT_404] });
  assert.match(said.error, /does not serve an attestation yet/);
  assert.equal(said.audits, 4);
});

test('a bad signature, wrong provenance or a registry that fails ends the check at once', async () => {
  const bad = await verifyWith({ audits: [{ status: 1, output: '1 package has an invalid registry signature' }, { status: 0, output: '' }] });
  assert.match(bad.error, /audit signatures failed/);
  assert.equal(bad.audits, 1);
  const wrong = await verifyWith({ tamper: PACKAGES[0] });
  assert.match(wrong.error, /commit/);
  assert.deepEqual([wrong.asked[PACKAGES[0]], wrong.audits], [1, 0]);
  const failing = await verifyWith({ status: 503 });
  assert.match(failing.error, /answered 503/);
  assert.equal(failing.asked[PACKAGES[0]], 1);
});
