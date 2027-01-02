# Evidence of the security case

What each Solution of [assurance.sacm](assurance.sacm) rests on. Each section says what the evidence shows, what it does
not, and where to check it. Settings on GitHub were read on 2 January 2027.

## Threat model

Shows that the threats, what is trusted and the defences are written down. It does not show that the list is complete.

- [threat-model.md](../threat-model.md): "What is trusted", "Threats and their defences", "Content from outside", "Out of scope".
- It is read again at each change to what a component accepts or to the release path
  ([assurance-case.md](../assurance-case.md)).

## Security review

Shows that someone looked for what the threat model missed, and what was done about it. An AI agent made the review, and
its record says what it did not cover.

- [review-2027-01-02.md](review-2027-01-02.md): twelve findings, each with what became of it. F2 and F12 are open.

## Hostile text

Shows that a component given markup as text draws text. The DOM is jsdom's, not a browser's.

- `packages/react/src/hostileText.test.tsx`: markup that would run is given to every exported component that takes text. No
  element comes of it, and a new component without a case fails the test.
- It fails when a component is made to write HTML from its text (tried with `Status`, 2 January 2027).

## No HTML from strings

Shows that the packages' source does not use the known ways to make HTML or code from a string. A caller's own
`dangerouslySetInnerHTML` still passes through.

- `eslint.config.mjs`: the rules for `packages/*/src`. `pnpm lint` runs in `check`, and allows no warning.
- CodeQL scans each pull request, and master's ruleset takes none with an open alert.

## Link addresses

Shows that a link DATUM draws opens only a scheme on its list, for made-up and for hidden addresses.

- `packages/react/src/links.property.test.tsx`: `ExternalLink`, `DownloadLink`, `safeHref`, `externalHref`.
- `packages/react/src/components/external-link/ExternalLink.test.tsx` and
  `packages/react/src/components/toggletip/Toggletip.test.tsx`: the cases one by one.
- `packages/react/src/untrustedValues.test.tsx`: a spread record cannot change `rel` or `target`.

## Number grammar

Shows that any text becomes a finite number, a request for more, or a refusal.

- `packages/quantity/src/quantity.property.test.ts` and `packages/quantity/src/quantity.test.ts`.

## Extreme values

Shows that the extreme numbers and long text the review found no longer hang or crash a component. It does not show that
no other content can: no test feeds a product's worth of data to every component.

- `packages/react/src/components/time-series-chart/extremeNumbers.test.ts` and `packages/charts/src/scale.test.ts`: times,
  values, references and windows.
- `packages/quantity/src/quantity.test.ts`, "text longer than any number".
- `packages/react/src/untrustedValues.test.tsx`: a draft with more than 100 decimals, and lengths in a server's page.

## Dependency controls

Shows that what ships, and what builds it, is pinned, audited and under a licence on the list.

- `pnpm-lock.yaml`: a version and a hash for each package. CI installs with `--frozen-lockfile`.
- `.github/workflows/ci.yml`: `pnpm audit --prod` and `pnpm licences:check` in `check`, and the `dependencies` job.
- `.github/workflows/audit.yml`: every dependency, each week. `.github/dependabot.yml`: seven days' wait.
- [security-practices.md](../security-practices.md): what stops a change, and how the fonts are checked.

## Workflow permissions

Shows that code in a pull request runs with a read-only token and no secret.

- `.github/workflows/ci.yml`: `permissions: contents: read`, and no checkout keeps its credentials.
- zizmor, in the `workflows` job, fails on a finding.
- GitHub: workflows get a read-only token by default. The repository has no Actions secret.

## Release path

Shows how a release is made so that what is published is what was packed. The split of `pack` and `verify`, and the
manifest's hash, run first at the release after 0.6.8.

- `.github/workflows/release.yml`: `tested`, `pack`, `verify`, `publish`, `published`.
- `scripts/release-publish.mjs`, `scripts/release-tested.mjs` and their tests, run by `pnpm scripts:test`.
- GitHub: the `npm` environment needs the maintainer's approval and takes only `v*` tags, which cannot be moved or deleted.

## Release 0.6.8

Shows that what npm serves as 0.6.8 was built from the signed tag's commit.

- [The release run](https://github.com/lasrod/datum-ui/actions/runs/53214999938), at `dacc06f`. Its `published` job checked
  npm's signatures and the provenance of the six packages.
- Packed again from `dacc06f` on another machine on 2 January 2027, five of the six tarballs were the same as npm's, byte for
  byte. In `datum-react` only the order of its dependencies in `package.json` differed, which is now fixed.

## Design principles

Shows how each of Saltzer and Schroeder's principles is met.

- [assurance-case.md](../assurance-case.md#design-principles).

## Common weaknesses

Shows which common weaknesses apply to a UI library and its release, and what counters each.

- [assurance-case.md](../assurance-case.md#common-weaknesses-and-what-counters-them).

## Response to faults

Shows that there is a way to report a fault in private, a limit for each kind, and a weekly search. The limits date from
2 January 2027, so nothing shows yet that they are kept.

- [SECURITY.md](../../SECURITY.md): private reports, answered within 7 days.
- [security-practices.md](../security-practices.md): "When a finding must be fixed".

## Accepted risk

Shows what risk remains, and that the maintainer accepted it.

- [threat-model.md](../threat-model.md): "Decided by the owner", 2 January 2027, and "Scorecard shortfalls accepted".
- [GOVERNANCE.md](../../GOVERNANCE.md): what is relied on in place of a second person, and "Continuity".
