# 0035 — Published to npm as @assurance-forge/datum-*

**Status:** accepted, 5 December 2026. Amends [0013](0013-distribution.md), item 7.

## Context

Assurance Forge has to install DATUM in CI without a token (issue #38, step 4). The packages were
`@datum-ui/*` local tarballs. The `@datum-ui` scope on npm belongs to someone else: it has held an
unrelated package since 2024. A product depending on `@datum-ui/*` names could therefore be given
code its author never wrote, if an install ever looked them up on the registry instead of in a
vendored tarball.

## Decision

1. **The packages are `@assurance-forge/datum-tokens`, `-quantity`, `-charts`, `-css`, `-fonts`
   and `-react`,** in an npm organisation the author owns. The scope says what the licence says:
   DATUM is Assurance Forge's design system. Classes (`.datum-*`), custom properties (`--datum-*`),
   file names (`datum-ui.css`, `datum-charts.js`, `datum-quantity.js`) and the plugin keep their
   names. The workbench is `@assurance-forge/datum-workbench`, and stays private.
2. **They are public on npm**, no longer `"private": true`. Publishing does not change what the
   licence allows; the source is public anyway.
3. **Only CI publishes,** from a tag `v<version>` that matches `package.json`
   (`.github/workflows/release.yml`). It packs, installs the tarballs in clean consumers
   (`release:verify`), and publishes those same tarballs, in dependency order, with provenance. A
   prerelease goes to the `next` dist-tag, a release to `latest`. The tarballs and their manifest
   are also attached to a GitHub release.
4. **Trusted publishing (OIDC), not a stored token,** once the packages exist. npm configures a
   trusted publisher per existing package, so the first release uses a granular token in the
   `NPM_TOKEN` secret, which is deleted afterwards. The publish job runs in the `npm` environment,
   which can require an approval.

## First release

Done for 0.4.0-rc.2 on 5 December 2026: the token is deleted, and all six packages trust
`release.yml` in the `npm` environment. A trusted publisher is added with
`npm trust github <package> --repo lasrod/datum-ui --file release.yml --env npm --allow-publish`.

1. Create the npm organisation `assurance-forge` (free, public packages).
2. Create a granular access token that can publish to that scope, and store it as the secret
   `NPM_TOKEN` in the `npm` environment, for this one run.
3. Tag the release, `git tag v<version>` and `git push origin v<version>`. The workflow publishes
   the six packages.
4. On npmjs.com, for each package, add a trusted publisher: repository `lasrod/datum-ui`, workflow
   `release.yml`, environment `npm`. Then delete `NPM_TOKEN` and revoke the token, and remove
   `NODE_AUTH_TOKEN` from the publish step.

## Not chosen

- **Keeping `@datum-ui`.** The scope is not ours.
- **`@lasrod/datum-*`.** It works, but names a person rather than the product the licence ties
  DATUM to.
- **GitHub Packages.** Installs need a token even for public packages, and the scope would have to
  be `@lasrod`.
- **A git dependency.** Packages need a build, with Python for the tokens, and their workspace
  dependencies do not resolve from a git URL.

## Consequences

- Every consumer changes its imports from `@datum-ui/x` to `@assurance-forge/datum-x`. The changelog
  says how.
- A published version can be withdrawn only within 72 hours, so `release:verify` must pass before
  publishing.

## Changed after 0.4.0-rc.3: a guarded path from a tag to npm (#58)

A review of the repository for its use in Assurance Forge found that pushing any `v*` tag published to
npm with nothing else checked. The path is now guarded at each step:

- **Settings.** A ruleset on master requires CI's four checks and blocks force pushes and deletion. A
  ruleset on `v*` tags blocks moving or deleting one. The `npm` environment deploys only from `v*`
  tags. Dependabot alerts and security updates, secret scanning, push protection and CodeQL are on.
- **Workflows.** Every action is pinned to a commit, with its version in a comment, so a retargeted tag
  cannot change what runs. Checkouts keep no credentials. The release refuses a tag whose commit is
  not on master. The job that publishes installs one exact npm version. The gitleaks archive is checked
  against a recorded digest.
- **Dependencies.** CI fails on a known advisory in what consumers install (`pnpm audit --prod`), and
  Dependabot opens one grouped pull request a week for the packages and one for the actions.

Not yet done, and tracked in #58: a person's approval for each release, signed tags, an SBOM and an
attestation on the GitHub release, a Scorecard workflow, and a threat model.
