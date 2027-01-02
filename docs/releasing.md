# Releasing

How a version of DATUM reaches npm, what stops it, and what to do when it stops. The reasons are in the
[threat model](threat-model.md).

## What is checked, and when

| When | What must pass | Enforced by |
| --- | --- | --- |
| Before a merge to master | `secrets`, `workflows`, `sbom`, `check`, `coverage`, `release`, `browser` (Chromium), `dependencies`, `sign-off`, and CodeQL with no alert, on a pull request | The ruleset on master |
| Before publication | Every CI job on master at the tagged commit (`dependencies` and `sign-off` run on pull requests only), and `browser-engines` in Firefox and WebKit | `release.yml`, the `tested` job |
| Before publication | A person's approval | The `npm` environment |
| After publication | npm serves the six packages, signed, with provenance that names this repository, workflow, tag and commit | `release.yml`, the `published` job |

`browser` and `browser-engines` each pass only when all three parts of that engine passed ([0090](decisions/0090-the-browser-checks-run-in-three-parts.md)).

Firefox and WebKit are not required to merge because of their time. In the last four runs of CI before 28 December
2026, the Chromium job took 21 to 29 minutes, WebKit 27 to 36 and Firefox 59 to 87. They run on every pull request all
the same: read them before merging, since a failure there stops the next release.

## Checklist

1. On a branch: the new version in every `package.json` and the plugin, and in the installation examples; the
   changelog's `Unreleased` section under the version. Read the [threat model](threat-model.md) against what changed since the
   last release, and say in the pull request what was found. Then `pnpm check`, and `pnpm accept`.
2. Merge it, and wait for every CI job on master to pass, Firefox and WebKit included.
3. Tag that commit, signed, and push the tag: `git tag -s v<version> -m "v<version>"`, `git push origin v<version>`.
4. `release.yml` checks the tag and CI's results, packs the tarballs and installs them in clean consumers. Read those
   jobs, then approve the `npm` deployment. The maintainer approves it, never an agent.
5. Wait for the `published` job. It is the evidence that what npm serves is what was tested.

## When it stops

- **`tested` failed:** a CI job on master failed or has not ended. Wait for it, or run it again if the failure was the
  runner's. Then choose **Re-run failed jobs** in the release run. A real failure needs a fix and a new version, as a
  pushed tag cannot move.
- **`verify` failed:** the packages do not install or build in a clean project. If a new version of Vite, Next or React
  is the cause, fix it in a new version.
- **`publish` failed part way:** choose **Re-run failed jobs**. The same tarballs are used, what npm already has is
  compared and left, and the rest is published. **Re-run all jobs** packs the tarballs again. They should have the same bytes,
  as packing is repeatable after 0.6.8, but a changed runner could still make others.
- **"npm has … with other bytes":** nothing was written by this run. A version on npm cannot be replaced, so find out where
  those bytes came from before anything else. If this project's workflow did not publish them, treat it as a
  compromise: see [SECURITY.md](../SECURITY.md). Otherwise release a new version.
- **"the registry answered …" or "could not be reached":** npm did not say what it holds, so nothing was published. Try again
  when it answers.
- **"npm does not show and serve the whole release":** npm took the packages, and after fifteen minutes had not shown them
  all, or showed one whose tarball it did not serve yet (#427). Wait until it shows six at the version, so that nothing
  is published twice, then choose **Re-run failed jobs**.
- **A dist-tag names another version:** the packages are out, and the GitHub release is not made. Set it with
  `npm dist-tag add <package>@<version> latest`, then re-run the failed jobs.
- **`published` failed:** the version is out. Read which check failed. Where the source or commit is not this release's,
  treat it as a compromise. npm can take some minutes to serve attestations. The job waits up to
  ten for them: if it says they are not served yet, run it again later.

## Going round a rule

One person maintains DATUM, so nobody else can approve a release or repair a setting. An administrator can bypass the
`npm` environment's approval. That is kept for an emergency alone: a security fix, or a broken release, that the
normal way cannot get out in time. The ruleset on master and the one on `v*` tags have no bypass; going round one
means turning it off.

Each time, write an issue the same day that says what was bypassed, why the normal way could not be used, the commit
and the version, which checks had not passed, and when they did. Turn on again whatever was turned off, and run the skipped
checks afterwards. A slow job is not an emergency.

**If the maintainer's account is lost,** recover it with GitHub's recovery codes, and npm's for npm. Until then nothing can be
published, which is the intended result.

## An advisory in a dependency

`audit.yml` asks each Wednesday for known advisories in every dependency, and its summary keeps two lists apart. A failed
run is mailed to the maintainer. CI stops a change on the first list alone (`pnpm audit --prod`).

- **What products install:** fix it now, and release. Raise the dependency, or override it in `pnpm-workspace.yaml` where
  what needs it has no new version yet, and say in the changelog what a product should do.
- **What builds and tests DATUM:** it reaches no product by itself. Ask whether the faulty code runs on
  anything from outside, or in a job that packs or publishes. If so, fix it before the next release; if not, take the
  update when Dependabot proposes it.
- **No fixed version:** open an issue with the advisory, what brings the package in and why it can wait. Do not hide the
  advisory from the audit.
- **An override** is a debt: write beside it what it is for and what would end it.

An audit says whether someone has reported a fault in a version. It does not say that the bytes are the ones the author
published: the lockfile's integrity hashes and, for a release, npm's signatures do.
