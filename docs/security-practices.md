# Security practices

How this repository handles dependencies, findings, secrets and access. How to report a vulnerability is in
[SECURITY.md](../SECURITY.md), and why these are enough is in the [assurance case](assurance-case.md).

## Dependencies

- **Chosen** only where writing it here would be worse: it is maintained, does one job, and has a licence on the list in
  `scripts/licence-check.mjs`. What ships beside DATUM needs a decision record, as
  [0003](decisions/0003-headless-library.md) is for React Aria, and a row in
  [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).
- **Obtained** from npm by pnpm, at the version and hash in `pnpm-lock.yaml`. CI installs with `--frozen-lockfile`.
  Actions are pinned to a commit.
- **Tracked** by Dependabot, which proposes updates weekly once a version is 7 days old. An update is merged, or
  declined with its reason, within 30 days.

## When a finding must be fixed

| Finding | Limit | What enforces it |
| --- | --- | --- |
| A known advisory, of any severity, in what products install | Before the next merge, and released within 14 days | `pnpm audit --prod` in `check` |
| A high or critical advisory, or malware, in a dependency a change would add | The change is not merged | `dependencies` |
| An advisory in what only builds or tests DATUM | 30 days; before the next release if it runs on outside content or in a job that packs or publishes | `audit.yml`, weekly |
| A licence not on the list, in what products install | The change is not merged | `pnpm licences:check` in `check` |
| CodeQL: high or critical | Before the merge; on master, 14 days and before the next release | CodeQL |
| CodeQL: medium or lower | 60 days | CodeQL |
| A fault in DATUM's own code, reported or found: high or critical | Released within 14 days of being confirmed | The maintainer |
| The same, medium or lower | Released within 60 days | The maintainer |
| A fixed vulnerability, made known in an advisory | At most 30 days after the release with the fix | The maintainer |
| A workflow finding, any | Before the merge | `workflows` (zizmor) |

**The fonts** are checked another way, since their sources are development dependencies and only their bytes ship:
`pnpm fonts:check` compares the bytes with the locked packages, and [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)
gives their licence.

Master's ruleset has required CodeQL with no open alert, `dependencies`, `coverage` and `sign-off` since 2 January 2027, with no bypass.

**A finding that does not affect DATUM** is dismissed where it was raised, with the reason. If the component ships
beside DATUM, the release also says so in an [OpenVEX](https://openvex.dev) file. None has needed one. What to do about
an advisory, step by step, is in [releasing.md](releasing.md#an-advisory-in-a-dependency).

## Secrets and credentials

- **None is stored for publishing.** npm trusts the release workflow itself, by a token that lives for that job alone
  ([decisions/0035](decisions/0035-npm-scope.md)). Workflows use GitHub's own token, read-only unless a job says why.
- **None goes into the repository.** GitHub refuses a push that holds one, and gitleaks scans the whole history in CI.
- **The maintainer's own** are the GitHub and npm accounts, each with two-factor authentication, and the key that signs
  tags. They stay on the maintainer's devices.
- **If one may be exposed,** it is revoked that day, replaced, and what it was used for is checked. The signing key is also
  replaced when the device that holds it is retired. A secret that reached a commit is treated as exposed, even if
  the commit is removed.
- **A new secret** in the repository's settings needs a decision record with who may use it and when it is replaced.
