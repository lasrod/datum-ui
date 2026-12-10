# move-family (parked, not merged)

The tool that made the #60 moves (#105 to #119). It moves one family into its folders: CSS, React,
tests, specimen, browser checks, registry and CHANGELOG. Parked here so it survives; not part of
`pnpm check`.

    DATUM_ROOT=c:/development/datum-ui node scripts/move-family/move-family.mjs scripts/move-family/configs/quantity.json

Then `pnpm typecheck`, `pnpm registry`, `pnpm css:bundle`, `pnpm check` and `pnpm accept`.

Config keys: `name` (folder, the registry row in kebab case), `Name` (PascalCase file stem), `label`
(the row's name, if it differs), `css`, `react`, `tests` (whole files), `describes` (`{ file: [names] }`,
cut into `<Name>.test.tsx`), `blocks` (Block titles), `also` (page declarations to move with them),
`state` (declarations inside ComponentsPage that only the blocks use), `checks` (heading prefixes in
interact.mjs).

It refuses, rather than guessing, when a block uses state from the page function that is not named
in `state`, or when a moved checks section declares something the rest of interact.mjs uses.
`quantity.json` is ready to run against master. Files shared by several rows (`layout.css` with
`Layout.tsx`, `overlay.css` with `Overlay.tsx`, `field.css`, `selection.css`) have to be split first:
the tool moves whole files only.
