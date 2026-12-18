# How DATUM's documents are written

For anyone writing in `docs/`, a decision, a changelog entry or a pull request. `pnpm docs:check` checks what a
machine can; a reviewer checks the rest.

## Lead with the point

- The first sentence says what the reader needs: what the thing is, what changed, what was decided.
- One topic per paragraph, and short paragraphs. A list when the items are parallel; a table when they have
  the same parts.
- Name the reader when it matters: a product's engineer, a reviewer, an agent.

## Claim only what was checked

- Say what was tested, how, and where: "in Chromium, with axe", not "accessible".
- Say what was not tested, as plainly as what was.
- No word that sells: not `seamless`, `robust`, `powerful`, `simply`, `obviously`, `fully accessible`.
  `pnpm docs:check` refuses these in the live documents.
- A number has its unit and its source.

## Plain words

- Short words, active voice, the present tense for what is true now.
- The words a person sees in the interface, in its case: "Escape", "Tab", "Shift+F10".
- A term the contract defines is used as it defines it, every time.

## Links and the map

- Link to the record behind a rule: `decisions/NNNN`, the issue.
- Every relative link leads to a file that is there. `pnpm docs:check` checks it.
- A new document in `docs/` gets a row in [README.md](README.md), the map. `pnpm docs:check` refuses one that
  has none.

## Records stay as they were decided

A decision is not rewritten. A later change is added at its end, as "**Added by #N.**" or "**Changed by #N.**",
newest first ([decisions/template.md](decisions/template.md)). Design notes in `designs/` and pages in `history/`
are kept as written.
