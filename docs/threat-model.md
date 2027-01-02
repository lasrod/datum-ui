# Threat model

What DATUM trusts, what could go wrong between this repository and a product that installs it, and the
defence for each. Part of the plan to make DATUM a repository Assurance Forge can trust (#58, #64).

DATUM is a UI library: CSS, tokens, fonts, a charts script, a quantities script and React components. It
holds no secrets, runs no server and stores nothing. The realistic risk is its supply chain: code reaching
a product that its author never wrote or reviewed.

## What is trusted

- **The maintainer's GitHub account,** which can merge to master and push tags. Everything else follows
  from it.
- **GitHub Actions and its hosted runners,** which build, check and publish.
- **npm,** which serves the packages, and its trusted publishing (OIDC), which lets one workflow publish
  them with no stored token (`decisions/0035`).
- **The dependencies the lockfile names,** at the versions and integrity hashes it records.
- **The actions the workflows use,** each pinned to a commit.

## Threats and their defences

| Threat | Defence |
| --- | --- |
| A change reaches master unchecked | A ruleset on master requires the CI checks (`secrets`, `check`, `coverage`, `browser`, `release`, `workflows`, `sbom`, `dependencies`, `sign-off`) and a clean CodeQL result, takes a change only through a pull request, and blocks force pushes and deletion. Branches are deleted on merge. The checks in Firefox and WebKit run too, and are required to release, not to merge ([releasing.md](releasing.md)). |
| A release goes out that failed in one browser | `release.yml` asks for the tagged commit's CI on master and refuses unless every job passed, in Chromium, Firefox and WebKit (`scripts/release-tested.mjs`, #380). |
| A tag is moved to other code after it is published | A ruleset on `v*` tags blocks moving or deleting them. |
| Any tag publishes | `release.yml` refuses a tag that is not on master, one that does not name the version in `package.json`, and one that is not an annotated tag whose signature GitHub verified. These checks stop mistakes: they are in the tagged commit's own copy of the workflow, so whoever can push a tag could leave them out. The approval does not depend on them. The `npm` environment deploys only from `v*` tags. |
| A release goes out that no person approved | The `npm` environment requires the maintainer's approval before the publish job runs. An agent never approves a deployment: that is a rule agents follow, and GitHub does not enforce it. |
| A stolen npm token publishes | No token is stored: each package trusts `release.yml` in the `npm` environment, and nothing else. |
| What is published differs from what was checked | The publish job publishes the tarballs the `pack` job made and the `verify` job installed in clean projects, and builds nothing. Before it writes, it checks the manifest against the hash `pack` gave, each tarball against the manifest, and the manifest against the tagged commit (`scripts/release-publish.mjs`, #379). |
| A release that stopped part way is finished with other bytes | A version npm already has must have the same integrity as the tarball here, and a file on the GitHub release the same SHA-256; any other stops the run, and so does a registry that does not answer. Nothing there is replaced. |
| The files of a GitHub release are replaced later | Releases are immutable since 2 January 2027: GitHub locks the files and the tag once one is published. 0.6.8 and earlier are not covered. |
| What npm serves is not what was published | After publication a job that cannot publish installs the six exact versions, has npm verify their signatures and attestations, and checks that each one's provenance names this repository, workflow, tag, commit and tarball. |
| A changed action runs in a workflow | Every action is pinned to a commit, with its version in a comment. Dependabot proposes updates weekly. |
| A compromised release of a dependency or action is taken up | Dependabot proposes a version only once it is 7 days old, by when most are found and pulled; security updates do not wait. The lockfile pins each package's integrity hash. |
| A pull request gives itself a token that writes | One from a fork cannot: GitHub holds it to reading. One from a branch of this repository can, by editing a workflow, and zizmor stops its merge but not its run. Only the maintainer's account can push a branch. Such a run finds no stored secret, and cannot publish: the `npm` environment takes only `v*` tags, with an approval. |
| A workflow is written unsafely | zizmor checks every workflow in CI (the `workflows` job): unpinned actions, persisted credentials, cache poisoning, template injection, excessive permissions. Any finding fails it. |
| A cache poisons a release | The release jobs use no cache: they install what the lockfile names. |
| Code outside the lockfile changes a release | Installing the packages as a product would brings in the newest Vite, Next and React. Only the `verify` job runs them, after the tarballs are handed over, and it can change only its own copy. |
| The job holding the publishing identity runs something unvetted | It installs nothing: it runs the npm that its exact Node version ships, and checks the version. |
| A tool that describes a release tampers with it | The SBOM is made in a job of its own, which never sees the tarballs. |
| A checkout leaves a token for later steps | Every checkout sets `persist-credentials: false`. Jobs have read-only permissions unless they need more, and say why. |
| A downloaded tool is swapped | gitleaks is checked against the SHA-256 recorded when its version was chosen. |
| A secret is committed | gitleaks scans the whole history in CI. Secret scanning and push protection are on. |
| A shipped dependency has a known advisory | `pnpm audit --prod` fails CI. Dependabot alerts and security updates are on. |
| A build or test tool has a known advisory | `audit.yml` audits every dependency each week and reports the two scopes apart (#381). [releasing.md](releasing.md) says what to do about one. |
| A change brings in a dependency with a known advisory, or malware | On a pull request the `dependencies` job refuses one that is high or critical, whether it ships or only builds DATUM. |
| A flaw in DATUM's own code | CodeQL scans each change. |
| Content from a product's documents runs as script | See below. |

## Content from outside

A product may show text it did not write, such as a safety case's statements or a file's names. DATUM's
React components render every text prop and child as text, never as HTML, and no component writes HTML
from a string: ESLint refuses the ways to do it, and a test gives every component markup to show. Three components draw an address, and ESLint refuses a fourth that
does not say how it checks one:

- **`Toggletip`'s `link.href`** must be relative, or use http, https, mailto or the page's own scheme
  (`safeHref`, exported); any other, such as `javascript:` or `data:`, is left out, with a warning in the console.
- **`DownloadLink`'s `href`** must be relative, or use http, https, blob or the page's own scheme; any other is left
  out in the same way.
- **`ExternalLink`'s `href`** opens only as http or https, or a scheme the product gives (`externalHref`); any other
  shows as text.

**Numbers and long text** must not hang the page. A chart draws no ticks for numbers too large to step through, and
leaves out a time or a reference that is not finite. A number field refuses text longer than any number.

**What a product passes on is its own.** Props a component does not know go to its element, `dangerouslySetInnerHTML`
among them, so a product never spreads a record it did not write into a component. A style value that could start
another declaration, such as a chart's height, is left out, since a server writes styles as text.

**Misleading text** is shown as given: a name can hold look-alike letters, or characters that turn the direction of the
text. Only the address an `ExternalLink` shows is guarded against them.

React 19 blocks `javascript:` URLs too; these lists do not rely on it.

Plain HTML has no such checks: a product that builds DATUM's markup from untrusted content escapes it
itself, as it would any other markup, and checks the scheme of each link, which escaping does not
([integration.md](integration.md#content-your-product-did-not-write)).

## How to check a release

- **The npm provenance:** `npm audit signatures` in a project that installed the packages, or the
  provenance shown on each package's npm page, which names this repository, `release.yml` and the commit.
- **The files attached to a GitHub release** (the tarballs and `datum-ui.cdx.json`, the CycloneDX bill of
  materials): `gh attestation verify <file> --repo lasrod/datum-ui`. The bill of materials is the
  repository's: every package the lockfile resolves, development tools included, and the workflows' actions.
  It is a superset of what the packages ship. One per package, of only what it ships, waits on `pnpm sbom`
  (pnpm 12).
- **The same, from the release alone:** `gh attestation verify <file> --repo lasrod/datum-ui --bundle datum-ui.intoto.jsonl`,
  with the attestation attached to each release after 0.6.8.
- **Who released it:** the tag is signed by the maintainer, [@lasrod](https://github.com/lasrod), and GitHub shows it as
  verified, with the name of the account. The workflow checks that it is verified, not whose it is. The provenance must name `lasrod/datum-ui`, `.github/workflows/release.yml` and that tag.
- **The tarballs against `manifest.json`** attached alongside them, which names the commit and each
  tarball's SHA-256.

## Out of scope

- A compromise of GitHub, npm or the maintainer's account.
- The products that install DATUM: their own build, hosting and content handling.
- Denial of service against a server: DATUM serves nothing.
- Development tools that never ship, beyond keeping them free of known advisories.

## Decided by the owner

On 9 December 2026 (#58):

- **A person approves each release.** The maintainer is a required reviewer on the `npm` environment, so the
  publish job waits after the tarballs are built and verified.
- **Tags are signed.** `release.yml` refuses a tag GitHub has not verified. Tag with `git tag -s`, or with
  `tag.gpgSign` set, using a signing key added to the tagger's GitHub account.
- **The Scorecard is published,** with a badge in the README, and the shortfalls below accepted.
- **Every CI job is a required check on master,** `workflows` and `sbom` included. The Firefox and WebKit jobs came
  later (#340) and are not: see below.

On 27 December 2026 (#380):

- **A sole maintainer approves releases,** as before. An administrator's bypass is kept for emergencies, each written
  down ([releasing.md](releasing.md)).
- **What a merge requires does not change.** The three engines are required at publication instead.

On 2 January 2027 (#440):

- **Master takes a change only through a pull request,** with the `dependencies`, `coverage` and `sign-off` jobs passed and
  no CodeQL alert, besides the jobs required before. No approval is asked for: the maintainer cannot approve their own.
- **The remaining risk is accepted.** One maintainer holds every key and reviews changes selectively, and no second person
  reviews them. What is relied on instead is in [GOVERNANCE.md](../GOVERNANCE.md#checks-in-place-of-a-second-person).
- **That one login can push a release tag and approve its release is accepted** (F2 of the
  [security review](security/review-2027-01-02.md)), since there is one maintainer.
- **The faults the review found in 0.6.8 count as vulnerabilities:** they are fixed in 0.6.9 and published in
  [an advisory](https://github.com/lasrod/datum-ui/security/advisories/GHSA-fx3c-8v9f-3h67).
- **Time limits:** a fault in DATUM's own code is fixed within 14 days if high or critical, else 60, and made known at most 30
  days after the release with the fix ([security-practices.md](security-practices.md#when-a-finding-must-be-fixed)).

npm's `latest` dist-tag, which a plain install takes, was 0.4.0-rc.2 until 0.4.0, the first release without a
suffix. `next` stays at 0.4.0-rc.14, the last candidate: do not install from it.

## Scorecard shortfalls accepted

From the first run on master (9 December 2026), each with its reason. Findings are in code scanning.

- **Code-Review (0):** one maintainer, so changes are merged without a second person's approval. The maintainer
  reviews selectively and approves each merge, and agents review too.
- **Branch-Protection (3):** master requires a pull request and the CI checks, and blocks force pushes and deletion, but no
  approving review, for the same reason: a sole maintainer cannot approve their own pull request. Releases
  need the maintainer's approval instead, on the `npm` environment.
- **Maintained (0):** the repository is under 90 days old. It clears itself.
- **SAST:** 5 in the first run, 10 on 1 January 2027.
- **CII-Best-Practices (0), Fuzzing (0):** first accepted, and taken up on 2 January 2027. The answers for the badge are in
  `.bestpractices.json`. Property tests (fast-check) cover the number grammar and the addresses a link may open.
- **Signed-Releases (0):** Scorecard looks for a signature among a release's files, and the attestation was kept by GitHub
  alone. It is attached to each release after 0.6.8, and the score rises as such releases replace the older ones it reads.
