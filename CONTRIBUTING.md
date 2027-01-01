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

## Working in the repository

If you are changing your own copy of DATUM, which the licence allows, the README explains how to run the workbench and the checks. `pnpm check` and `pnpm accept` must pass.
