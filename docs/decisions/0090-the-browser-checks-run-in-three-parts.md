# 0090: The browser checks run in three parts at once

Status: accepted (2026-12-29). Issue #390. Chosen by the owner from three options: three parts, two, or one as before.

## Context

A pull request waited for its slowest browser job. In Firefox that was 59 to 94 minutes, and still 35 once the
workbench was built one time and a slow layout was mended (#398). WebKit took 28 and Chromium 24 to 31. The time is in
the interaction checks, which did one family after another on one machine.

## Decision

1. CI runs each engine in three parts at once, each on a machine of its own with its own build and server
   (`browser-parts.yml`, `pnpm accept --part 1/3`).
2. A part has a third of the interaction's families and of the other steps, by the time they took. A family is never
   divided, and every family and step is in exactly one part. A time that is out of date makes the parts less even and
   leaves nothing out.
3. The jobs `browser`, `browser-engines (firefox)` and `browser-engines (webkit)` keep their names, and pass only when
   all the parts of their engine did. They fail when a part failed, was cancelled or was skipped. So the ruleset on
   master and the release's check (`scripts/release-tested.mjs`) wait for what they did before.
4. On a person's machine `pnpm accept` runs everything, one step after another. Parts are not run at once there: the
   checks of time and focus then fail for want of a processor.

## Rejected

- **Two parts:** fewer machines, and by the measured times about six minutes longer.
- **One job as before:** the wait for Firefox.
- **Fewer checks on a pull request:** a fault would be found after the merge.

## Consequences

- A run uses nine browser machines, not three, and the setup of six more. Standard machines are free for a public
  repository. The account's limit on machines at once is shared with its other repositories.
- To run a failed part again, run the failed jobs again: the other parts keep their result.
- The visual report is in the part that has the visual comparison.
