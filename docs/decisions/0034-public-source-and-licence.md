# 0034 — Public source under a licence tied to Assurance Forge

**Status:** accepted, 5 December 2026; its licence superseded by [0098](0098-apache-2-0.md), 2 January 2027. The repository is public. The owner decided not to have
`LICENSE` reviewed by a lawyer, and accepts the open questions below.

## Context

Every Assurance Forge release and hosted build already carries DATUM's compiled JavaScript and
CSS, so a private repository hides only the source. It costs Assurance Forge a great deal: CI
cannot build its interface, run browser tests, deploy the web app or make attested release
builds, and its SBOM cannot name DATUM's packages. Issue #38 records the decision to make DATUM
public, and the steps.

## Decision

1. **A custom licence, "DATUM Licence 1.0 (Assurance Forge only)"** (`LICENSE`). It allows use,
   copying, modification and redistribution as part of Assurance Forge or a modified version of
   it, including commercial use, and development and testing toward those. Nothing else.
2. **One licence for everything the author wrote here**, the `datum-ui-experts` plugin included.
   The plugin's agents and design contract are not offered to other projects.
3. **`@assurance-forge/datum-fonts` stays under the SIL Open Font License 1.1**, as IBM Plex is. Other
   third-party material is listed in `THIRD_PARTY_NOTICES.md`.
4. **The history is kept.** gitleaks over every commit found no secret. Its only findings are the
   sha256 of the token sources in the generated stylesheets' headers, now allowed in
   `.gitleaks.toml`. Authorship shows the author's name and the address already public on
   Assurance Forge's commits. CI scans the whole history on every push.
5. **The private products' internals are left out.** Simulation Studio, its geodata viewer and
   the Structured Translation Lab keep their names and specimens, but their folder paths, sizes
   and file names are no longer in the docs.
6. **Issues are welcome; outside pull requests are not taken** (`CONTRIBUTING.md`), so no
   contributor agreement is needed. Vulnerabilities go through GitHub's private reporting
   (`SECURITY.md`).
7. **Each package carries the licence.** `scripts/build-packages.mjs` copies `LICENSE` into the
   packages before they are packed. `pnpm plugin:sync` copies it into the plugin.
   `pnpm release:verify` checks that each installed package carries its licence.

## Not chosen

- **PolyForm Shield 1.0.0.** Its text has already been reviewed by lawyers, but it forbids only
  competing products and does not tie use to Assurance Forge.
- **Business Source License 1.1** with an Additional Use Grant for Assurance Forge. Its Change
  Date would make every version open after a few years, which was not wanted.
- **A non-commercial licence.** Companies use Assurance Forge for their safety work, and that
  would be commercial use of DATUM.
- **A fresh public history.** Nothing in the history needs removing.

## Open questions, accepted without legal review

- Whether "Modified Assurance Forge" (derived from its source, and with the same main purpose)
  is tight enough. A fork of Assurance Forge could be turned into an unrelated product.
- Whether sections 2 and 3 work for Assurance Forge's users, who receive DATUM inside an MIT
  application. The compiled interface has to carry the DATUM notice (section 3(b)).
- The patent grant and the patent-termination clause, and whether to keep them.
- The governing law and venue, which the licence does not name.

## Consequences

- Assurance Forge's README and website must say that its interface includes DATUM under its own
  licence. In OSI terms the shipped application is no longer wholly open source.
- Assurance Forge then changes as issue #38 lists: a normal dependency, CI builds and browser
  tests, attested releases, and an SBOM that names DATUM.
- Assurance Forge installs DATUM from npm, as `@assurance-forge/datum-*` ([0035](0035-npm-scope.md)).

- **Changed by [0098](0098-apache-2-0.md).** DATUM is under the Apache License 2.0, in place of the DATUM
  Licence 1.0 (items 1 and 2). The fonts' licence, the kept history and the rule on outside pull requests stand.
