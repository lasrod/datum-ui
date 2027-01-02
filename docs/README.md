# DATUM documentation

What each document is for, and the order to read them in. The repository's own README says what DATUM is and
how to install and build it.

## Read first

1. [design-spec.md](design-spec.md): the design intent, tokens, geometry, type and state language. Read it
   before any visual decision.
2. [component-contract.md](component-contract.md): the rules every component meets, by topic: layers,
   keyboard, focus, selection, quantities, text in other languages. Read it before building or changing one.
3. [component-status.md](component-status.md): how far each component is proven, draft, candidate or stable,
   and what it lacks. Generated from [components.json](components.json); never edit it by hand.
4. [integration.md](integration.md): what each product can use, and the limits that places on DATUM.

## Records

| Document | What it holds |
| --- | --- |
| [components/](components/) | One page per component, in a fixed outline: anatomy, states, keyboard, assistive technology, plain HTML, React, records. Each links to the contract's rules and the decisions behind them. |
| [decisions/](decisions/) | One record per decision, numbered, with its context, what was chosen, what was rejected and why. A rule in the contract cites the record behind it. New ones start from [decisions/template.md](decisions/template.md). |
| [designs/](designs/) | Design notes written before something was built: the options, and what the reviews found. What was built is in the decision the note names. |
| [style.md](style.md) | How the documents are written: the point first, only what was checked, plain words. |
| [development.md](development.md) | How to run the workbench, check a change, change the design and use the UI agents. |
| [screen-reader-passes.md](screen-reader-passes.md) | How to run a component with NVDA or VoiceOver, what to listen for in each, and how to record the pass that makes it stable. |
| [screen-readers/](screen-readers/) | A listening script per component, in [scripts/](screen-readers/scripts/README.md) with the order to run them in, and the record of each pass beside them. |
| [releasing.md](releasing.md) | How a version reaches npm: what must pass to merge and to publish, the checklist, what to do when it stops, and what to do about an advisory. |
| [backlog.md](backlog.md) | What DATUM lacks: confirmed defects, what is not built, what needs a person or a device, and what was closed. |
| [pilots.md](pilots.md) | What each product has still to do with DATUM, and what it has asked for. |
| [safety-tools.md](safety-tools.md) | What DATUM gives a safety or security tool, what it does not claim, and what was tested. |
| [threat-model.md](threat-model.md) | What DATUM trusts, what could go wrong between this repository and a product that installs it, and the defence for each. |
| [architecture.md](architecture.md) | How the packages fit together, who acts on them, and where each interface is described. |
| [assurance-case.md](assurance-case.md) | Why a product can rely on DATUM's security: the claim, the argument, the trust boundaries and the evidence. |
| [security/](security/) | The security case as an argument (`assurance.sacm`, for Assurance Forge), its evidence, and the security reviews. |
| [security-practices.md](security-practices.md) | How dependencies, findings, secrets and access are handled, and how soon a finding is fixed. |
| [roadmap.md](roadmap.md) | What DATUM means to do until the end of 2027, and what it will not do. |
| [history/](history/) | The first draft (v0.1.0) and the research it rested on, kept as they were. Superseded by the documents above. |

## Outside this folder

| Document | What it holds |
| --- | --- |
| [README.md](../README.md) | What DATUM is, its packages, install and build. |
| [CHANGELOG.md](../CHANGELOG.md) | What each release changed, and how to migrate. |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | How to propose a change, and what every change must meet. |
| [GOVERNANCE.md](../GOVERNANCE.md) | Who decides, who does what, and who can reach what. |
| [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md) | How people here treat each other, and where to report. |
| [SECURITY.md](../SECURITY.md) | How to report a vulnerability. |
| [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) | Third-party material and its licences. |

The agents' plugin carries copies of the design spec, the contract, the integration notes and the status page
(`pnpm plugin:sync`), so that it works without this repository.

The answers for the [OpenSSF Best Practices badge](https://www.bestpractices.dev/projects/19157) are in
`.bestpractices.json` at the root, which that site reads. Keep them true: `pnpm docs:check` refuses one whose evidence is
not there.
