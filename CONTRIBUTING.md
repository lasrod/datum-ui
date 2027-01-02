# Contributing

DATUM is the design system of [Assurance Forge](https://github.com/lasrod/assurance-forge). Its
source is open under the [Apache License 2.0](LICENSE), and any product may use it. What is built
here follows the needs of Assurance Forge and its author's other tools.

## Issues: welcome

Open an issue for:

- **A bug**: something that renders, behaves or reads wrong, with the component, theme, density,
  language and browser, and a screenshot.
- **An accessibility problem**: what you did, what you expected, and the assistive technology.
- **A need from Assurance Forge** that DATUM does not meet yet.

Security problems go through [SECURITY.md](SECURITY.md), not an issue.

## Pull requests: not accepted for now

DATUM does not take outside code contributions. A pull request from outside will be closed. Its
idea is welcome as an issue, and may be built in the repository's own way: a decision record,
a state matrix, a composition, and visual baselines (see `CLAUDE.md` and
`docs/component-contract.md`).

## What a change must meet

These hold for every change, whoever or whatever wrote it. They are also what to keep to in your own copy, which the
licence allows. [docs/development.md](docs/development.md) says how to install, run and check DATUM.

- **The checks pass:** `pnpm check` and `pnpm accept`.
- **Tests come with it.** New behaviour adds tests of it to the automated suite, and a fix adds one that fails without
  the fix: a unit test, or a browser check where only a browser can tell. `pnpm coverage` holds a floor for the packages
  products install.
- **The component contract** ([docs/component-contract.md](docs/component-contract.md)) is the standard for markup,
  CSS and behaviour, and [docs/style.md](docs/style.md) for the documents.
- **TypeScript and JavaScript** follow the recommended rules of ESLint, typescript-eslint and jsx-a11y and the rules of
  hooks, under TypeScript's `strict`. **CSS** follows `stylelint.config.mjs`: tokens, not raw values. Every file follows
  `.editorconfig`. CI enforces all of them with no warning allowed, and an exception is made on its line, with its reason.
- **A rule that changes** has a decision record ([docs/decisions/](docs/decisions/)).
- **What a product can see** is in the changelog.
- **The threat model is read again** when a change alters what a component accepts from a product, or the way to a release.
  The pull request says what was changed in [docs/threat-model.md](docs/threat-model.md), or that nothing was.

## Sign-off

Every commit since January 2027 ends with a `Signed-off-by` line with its author's name and address, which `git commit -s`
adds. By it the author certifies the [Developer Certificate of Origin 1.1](https://developercertificate.org/): that they
have the right to give the work under this licence. CI checks each commit of a pull request. What an agent writes is
committed in the maintainer's name, and it is the maintainer who certifies it.

Who decides is in [GOVERNANCE.md](GOVERNANCE.md), and how to treat each other in
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
