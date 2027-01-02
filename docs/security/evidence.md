# Evidence of the security case

What each Solution of [assurance.sacm](assurance.sacm) rests on. Each section says what the evidence shows, what it does
not, and where to check it. Settings on GitHub were read on 2 January 2027.

## Threat model

Shows that the threats, what is trusted and the defences are written down. It does not show that the list is complete.

- [threat-model.md](../threat-model.md): "What is trusted", "Threats and their defences", "Content from outside", "Out of scope".
- [CONTRIBUTING.md](../../CONTRIBUTING.md) and [releasing.md](../releasing.md) ask for it to be read again at each change to what
  a component accepts or to the release path, and before a release. That is new, so no record shows it kept yet.

**Where each group of threats in its table is argued in the case:**

| Threats | Argued under |
| --- | --- |
| A change reaches master unchecked; a secret is committed | Changes to master |
| Tags, approvals, tokens and tarballs of a release | Releases |
| What npm or GitHub serves later differs | Releases, and checking one |
| Workflows, actions, caches, tools and checkouts | Pull requests, and releases |
| Dependencies with an advisory, malware or unlocked code | Dependencies |
| A flaw in DATUM's own code | Common weaknesses, and faults found later |
| Content from outside | Text, links, numbers, sizes and extreme values |

## Security review

Shows that someone looked for what the threat model missed, and what was done about it. An AI agent made the review, and
its record says what it did not cover.

- [review-2027-01-02.md](review-2027-01-02.md): twelve findings, each with what became of it. F2 is accepted, not fixed.
- It read commit `7db0baf`. The fixes made since, to the chart, the number field, two components and the release path, have
  tests but no security review of their own.

## Hostile text

Shows that a component given markup as text draws text. The DOM is jsdom's, not a browser's.

- `packages/react/src/hostileText.test.tsx`: markup that would run is given to every exported component that takes text. No
  element comes of it, and a new component without a case fails the test. `Tooltip`'s text and `Field`'s suggestions are
  opened too.
- It covers each component, not each prop: text that a case never brings on screen, or a new prop of a component that has a
  case, is not noticed. The lint rules below hold for all of it.
- It fails when a component is made to write HTML from its text (tried with `Status`, 2 January 2027).

## No HTML from strings

Shows that the packages' source does not use the ways listed in the rules to make HTML or code from a string. A name put
together while running would pass them. A caller's own `dangerouslySetInnerHTML` still passes through.

- `eslint.config.mjs`: the rules for `packages/*/src`. `pnpm lint` runs in `check`, and allows no warning.
- `scripts/content-lint.test.mjs`: each way is given to the rules, and refused.
- CodeQL scans each pull request, and master's ruleset takes none with an open alert.

## Link addresses

Shows that a link DATUM draws opens only a scheme on its list, for made-up and for hidden addresses. The lists are in the
[threat model](../threat-model.md#content-from-outside). A product can add schemes to `ExternalLink`'s.

- Three components draw an address: `ExternalLink`, `DownloadLink` and `Toggletip`. ESLint refuses an `href`, `src` or the like
  on any other element in `packages/*/src`, and each of the three says on its line what checked it.

- `packages/react/src/links.property.test.tsx`: `ExternalLink`, `DownloadLink`, `safeHref`, `externalHref`.
- `packages/react/src/components/external-link/ExternalLink.test.tsx` and
  `packages/react/src/components/toggletip/Toggletip.test.tsx`: the cases one by one.

## Style values and link attributes

Shows that two kinds of value a product may not have written cannot do more than they are for.

- `packages/react/src/untrustedValues.test.tsx`: a chart's height or a column's width cannot add a declaration to a style in
  a server's page, and a spread record cannot change `ExternalLink`'s `rel` or `target`.

## Number grammar

Shows that the grammar makes of any text a finite number, a request for more, or a refusal. A field whose product allows text
(`acceptText`) also gives the product text that the grammar refuses, marked as text.

- `packages/quantity/src/quantity.property.test.ts` and `packages/quantity/src/quantity.test.ts`.

## Extreme values

Shows that the extreme numbers and long text the review found no longer hang or crash a component. It does not show that
no other content can: no test feeds a product's worth of data to every component.

- `packages/react/src/components/time-series-chart/extremeNumbers.test.ts` and `packages/charts/src/scale.test.ts`: times,
  values, references and windows.
- `packages/quantity/src/quantity.test.ts`, "text longer than any number": digits, and combining marks.
- `packages/react/src/untrustedValues.test.tsx`: a draft with more than 100 decimals.

## What a package does not do

Shows that the packages open no connection, store nothing and run no script when installed.

- `eslint.config.mjs`: no `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, `localStorage`, `sessionStorage`,
  `indexedDB` or cookie in `packages/*/src`.
- `scripts/content-lint.test.mjs`: those rules refuse each, no package has an install script, and no built style sheet names
  an address on another site.
- It covers DATUM's own code. React Aria, which `datum-react` installs, was not read for this.

## Dependency controls

Shows what holds for each kind of dependency:

| Kind | Pinned by hash | Audit | Licence |
| --- | --- | --- | --- |
| What products install | Yes | Any advisory stops a change | On the list, or the change stops |
| What builds or tests DATUM | Yes | A new one with a high or critical advisory stops a change; the rest are found weekly | Not checked |
| The fonts' sources | Yes, and the shipped bytes are compared with them | As what builds DATUM | Given in the notices |
| Vite, Next and React in `verify` | No: the newest in a range | No | No. They run apart from the tarballs that are published |

- `pnpm-lock.yaml`: a version and a hash for each package. CI installs with `--frozen-lockfile`.
- `.github/workflows/ci.yml`: `pnpm audit --prod` and `pnpm licences:check` in `check`, and the `dependencies` job.
- `.github/workflows/audit.yml`: every dependency, each week. `.github/dependabot.yml`: seven days' wait.
- [security-practices.md](../security-practices.md): what stops a change, and how the fonts are checked.

## Workflow permissions

Shows that a pull request's code finds no secret and cannot publish. From a fork its token only reads. From a branch of this
repository it could raise its token by editing a workflow; only the maintainer's account can push one.

- `.github/workflows/ci.yml`: `permissions: contents: read`, and no checkout keeps its credentials.
- zizmor, in the `workflows` job, fails on a finding.
- GitHub: workflows get a read-only token by default, which is not a ceiling for a branch of the repository. The repository
  has no Actions secret, and the `npm` environment takes only `v*` tags.

## Changes to master

Shows that a change enters master only through a pull request whose checks passed, and that outside code does not.

- GitHub, the ruleset on master: a pull request, nine required jobs, no CodeQL alert, no force push, and no bypass. No approval
  is asked for, since the maintainer cannot approve their own.
- `.github/workflows/ci.yml`: the `secrets` job scans the whole history. Push protection is on.
- [CONTRIBUTING.md](../../CONTRIBUTING.md): no outside pull request is merged. Nobody else can write to the repository.

## Release path

Shows how a release is made so that what is published is what was packed. The split of `pack` and `verify`, the
manifest's hash and the draft GitHub release ran first for [0.6.9](https://github.com/lasrod/datum-ui/actions/runs/53251662520).

- `.github/workflows/release.yml`: `tested`, `pack`, `verify`, `publish`, `published`.
- `scripts/release-publish.mjs`, `scripts/release-tested.mjs` and their tests, run by `pnpm scripts:test`.
- GitHub: the `npm` environment needs the maintainer's approval and takes only `v*` tags, which cannot be moved or deleted.
  Releases are immutable since 2 January 2027.
- npm: no token is stored. Each package trusts this workflow in that environment alone.

**What it does not stop:** an administrator can bypass the approval, kept for emergencies
([releasing.md](../releasing.md#going-round-a-rule)). One login can push a tag and approve its release (F2 of the review, accepted). That an
agent never approves one is a rule, and GitHub does not enforce it.

## Checking a release

Shows that a product can check where a release came from and what it was made with.

- [threat-model.md](../threat-model.md#how-to-check-a-release): the commands, for npm's packages and GitHub's files.
- `.github/workflows/release.yml`: the provenance, the attestation and the bill of materials, `datum-ui.cdx.json`. The
  attestation is among the files of each release after 0.6.8.

## Release 0.6.9

Shows that what npm serves as 0.6.9 was built from the signed tag's commit, on the present release path.

- [The release run](https://github.com/lasrod/datum-ui/actions/runs/53251662520), at `9ca53df`. `tested`, `pack`, `verify`, `sbom` and `publish` passed.
- Its `published` job failed at its first attempt: npm did not serve the attestation of `datum-react` yet. The same check, run
  by hand minutes later on 2 January 2027, passed: npm's signatures, and provenance that names this repository, tag and
  commit, for all six. The check now waits for npm, and still fails at once on a wrong answer (`scripts/release-publish.test.mjs`).
- [The GitHub release](https://github.com/lasrod/datum-ui/releases/tag/v0.6.9) is immutable. Its six tarballs have the same
  SHA-512 as npm's, compared the same day.
- It was not packed again on another machine. That was done for 0.6.8, below.

## Release 0.6.8

Shows that what npm serves as 0.6.8 was built from the signed tag's commit.

- [The release run](https://github.com/lasrod/datum-ui/actions/runs/53214999938), at `dacc06f`. Its `published` job checked
  npm's signatures and the provenance of the six packages.
- [repeat-build-0.6.8.md](repeat-build-0.6.8.md): packed again on another machine, five of the six were npm's byte for byte, with
  the hashes of all. In `datum-react` only the order of its dependencies differed, which is now fixed.

## Design principles

Shows how each of Saltzer and Schroeder's principles is met, and which one is met in part.

- [assurance-case.md](../assurance-case.md#design-principles).

## Common weaknesses

Shows which common weaknesses apply to a UI library and its release, what counters each and where that is shown, and which
of the CWE Top 25 were left out and why.

- [assurance-case.md](../assurance-case.md#common-weaknesses-and-what-counters-them).

## Response to faults

Shows that there is a way to report a fault in private, a weekly search, and a limit to fix each kind and to make it known.
The limits to answer a report date from 5 December 2026 and the rest from 2 January 2027, so nothing shows yet that they
are kept over time. The first faults under them, those of 0.6.8, were found, fixed in 0.6.9 and made known in
[an advisory](https://github.com/lasrod/datum-ui/security/advisories/GHSA-fx3c-8v9f-3h67) on 2 January 2027: within the limits, and one case only.

- [SECURITY.md](../../SECURITY.md): private reports, answered within 7 days.
- [security-practices.md](../security-practices.md): "When a finding must be fixed".

## Accepted risk

Shows what risk remains, and that the maintainer accepted it.

- [threat-model.md](../threat-model.md): "Decided by the owner", 2 January 2027, and "Scorecard shortfalls accepted".
- [GOVERNANCE.md](../../GOVERNANCE.md): what is relied on in place of a second person, and "Continuity".
