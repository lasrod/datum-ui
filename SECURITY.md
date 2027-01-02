# Security policy

## Reporting a vulnerability

Report it privately through GitHub:
[**Security → Report a vulnerability**](https://github.com/lasrod/datum-ui/security/advisories/new).
Please do not open a public issue, pull request or discussion for it.

Say what is affected (package, component or script, and version or commit), how to reproduce it,
and what an attacker could do with it. A proof of concept helps.

DATUM has one maintainer. Expect an acknowledgement within 7 days, and an assessment with a plan
within 30. A fault rated high or critical is fixed and released within 14 days of being confirmed, and any other within 60.
The advisory is published, with credit to you unless you prefer otherwise, once Assurance Forge has a release that carries
the fix, and at most 30 days after DATUM's own.

## Supported versions

Before 1.0 only the latest release gets security fixes, and it gets them until the next one is out. From then on the
earlier version gets none: the way to a fix is to upgrade, and the changelog says how. Assurance Forge pins the DATUM version it
ships, so a fix reaches its users through an Assurance Forge release.

## How a report is handled

1. The maintainer acknowledges it, tries to reproduce it, and says whether it is accepted and how severe it is.
2. The fix is made in a private fork, with a test that fails without it.
3. It is released as a new version, whose changelog names it under **Security**.
4. A [GitHub advisory](https://github.com/lasrod/datum-ui/security/advisories) is published, with a CVE where one is due,
   the versions affected and what a product should do.

Every vulnerability found in DATUM is published there, whoever found it. The first are those the
[security review of 2 January 2027](docs/security/review-2027-01-02.md) found in 0.6.8. They are fixed in 0.6.9 and described in
[GHSA-fx3c-8v9f-3h67](https://github.com/lasrod/datum-ui/security/advisories/GHSA-fx3c-8v9f-3h67).

How dependencies, findings and secrets are handled is in [docs/security-practices.md](docs/security-practices.md), and how
to check a release in [docs/threat-model.md](docs/threat-model.md#how-to-check-a-release).

## What is in scope

- The packages: `@assurance-forge/datum-react`, `@assurance-forge/datum-css`, `@assurance-forge/datum-tokens`, `@assurance-forge/datum-quantity`,
  `@assurance-forge/datum-charts` and `@assurance-forge/datum-fonts`, as packed by `pnpm release:pack`. For example: a
  component that renders a string it is given as HTML, a way for content to escape its region or
  imitate DATUM's chrome, or a stylesheet that loads from a third party.
- The build and release scripts in `scripts/` and `packages/*/scripts/`, if they can be made to
  produce a package that differs from its sources.
- The `datum-ui-experts` Claude Code plugin, if its instructions lead an agent to run or install
  something it should not.

## What is not

- The workbench (`apps/workbench`). It is a local development tool, not a deployed service.
- Vulnerabilities in development-only dependencies (Vite, Vitest, Playwright, jsdom) that do not
  reach a packed package. These are fixed by routine updates; an issue is fine.
- Assurance Forge itself. Report those at
  [lasrod/assurance-forge](https://github.com/lasrod/assurance-forge/security).
