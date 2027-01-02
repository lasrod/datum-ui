# Governance

One person maintains DATUM: directs the work, decides, reviews changes selectively, and approves every merge and release.
AI agents do much of the design and engineering under that direction, and review too. There is no second maintainer, and
[Checks in place of a second person](#checks-in-place-of-a-second-person) says what is relied on instead.

## Decisions

- **The products come first.** What is built follows the needs of Assurance Forge and the maintainer's other tools
  ([CONTRIBUTING.md](CONTRIBUTING.md)).
- **The maintainer decides** the design direction, the rules, and what is released. A direction the contract does not
  settle is chosen from screenshots of the options.
- **Anyone can propose** or object in an [issue](https://github.com/lasrod/datum-ui/issues). The maintainer answers
  there, and the answer is final.
- **Decisions are written down,** numbered, with what was rejected and why: [docs/decisions/](docs/decisions/). A rule
  in the [contract](docs/component-contract.md) cites the one behind it.
- **Breaking changes** are allowed in a minor version before 1.0. The [changelog](CHANGELOG.md) says how to migrate.

## Roles

| Role | Who | Does | May not |
| --- | --- | --- | --- |
| Maintainer | Jesper Brännström ([@lasrod](https://github.com/lasrod)) | Directs the work and decides; reviews changes selectively; answers issues; approves each merge; signs each release tag and approves its publication; receives vulnerability and conduct reports | |
| Reporter | Anyone | Opens issues | Have a pull request merged: outside code is not taken ([CONTRIBUTING.md](CONTRIBUTING.md)) |
| Agents | The `datum-ui-experts` and general coding agents, in sessions the maintainer runs | Design, build, test and review, by `CLAUDE.md` and the contract | Approve a release, or change what the contract does not settle |
| Dependabot | GitHub | Proposes dependency and action updates | Merge |

## Who can reach what

The maintainer alone has access to each of these:

- The GitHub repository, its settings, its security advisories and its `npm` environment.
- The `@assurance-forge` scope on npm.
- The signing key for release tags.

**Anyone who is to get more than read access** is reviewed first. The maintainer confirms who they are, reads their
earlier work in public, and writes the grant down here. They get the least access the work needs, with two-factor
authentication on, and it is taken away when the work ends. Nobody has been granted any so far.

## Checks in place of a second person

- **The maintainer's own review,** of the changes that need it: not of every line.
- **Required checks on master,** through a pull request: types, unit tests and their coverage, lint, CodeQL, the
  browser checks in Chromium, a trial release installed in clean projects, a secret scan, and checks of new
  dependencies, sign-offs and the workflows ([docs/releasing.md](docs/releasing.md)).
- **More before a release:** the same browser checks in Firefox and WebKit, and the maintainer's approval.
- **Review by agents** that did not write the change: a design reviewer and an accessibility auditor. They are not
  people, and their review is not counted as a person's.
- **Releases that can be checked** by whoever installs them
  ([docs/threat-model.md](docs/threat-model.md#how-to-check-a-release)).

## Continuity

If the maintainer cannot go on, nobody else can merge or publish today. The licence lets anyone carry on from the
source, and the decisions, tests and release process are all in this repository. A published version stays on npm, and
a product that pins one keeps working.
