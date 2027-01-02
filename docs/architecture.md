# Architecture

How DATUM is put together: its packages, what depends on what, who acts on it, and what it offers a product. The
reasons are in [decisions/0001](decisions/0001-layered-architecture.md) and the records it is followed by.

## Packages

Each layer works without the ones after it.

| Package | Made from | Gives | Depends on |
| --- | --- | --- | --- |
| `datum-tokens` | `packages/tokens/tokens/*.json` | CSS custom properties, TypeScript values, an ImGui header | nothing |
| `datum-fonts` | fontsource's IBM Plex | Font files and one stylesheet | nothing |
| `datum-css` | `packages/css/src` and the tokens | Every component's look, for plain HTML | `datum-tokens` |
| `datum-quantity` | `packages/quantity/src` | The rules for numbers typed, shown and stepped | nothing |
| `datum-charts` | `packages/charts/src` | Live time series on a canvas | `datum-quantity` |
| `datum-react` | `packages/react/src` | Markup, ARIA and keyboard behaviour over the CSS | the four above but the fonts, and React Aria |

- **The CSS decides how a component looks; React only adds behaviour.** State is read from real attributes and
  pseudo-classes, so plain HTML shows every state.
- **Numerical rules live in `datum-quantity` alone,** so React and plain HTML refuse the same text.
- **Generated files are committed** in each `dist/`, for products with no build step. `pnpm check` builds them again
  and fails on any difference.

## Around the packages

- **`apps/workbench`** shows every component in every state. The browser checks run on it. It is not published.
- **`plugins/datum-ui-experts`** holds the agents and a copy of the contract. It is installed from this repository.
- **`scripts/`** checks, packs and publishes.

## Actors, and what each does

| Actor | Does | Through |
| --- | --- | --- |
| A person using a product | Types, points, reads | The product's page, where DATUM's markup runs |
| A product | Gives components text, addresses and values; acts on what they report | Props and callbacks, or markup and attributes |
| The maintainer and agents | Change the source | A pull request that CI checks |
| CI | Builds, checks, and on a signed tag packs the release | GitHub Actions |
| The maintainer | Signs the tag and approves publication | Git, and the `npm` environment |
| npm and GitHub | Serve the packages and the files of a release | HTTPS |

A component runs in the product's page with the product's rights. It sends nothing over the network, stores nothing
and reads no cookie. What crosses from one actor to another, and what guards it, is in the [assurance case](assurance-case.md#trust-boundaries).

## What a product can use

| Interface | Where it is described |
| --- | --- |
| The TypeScript API of each package | `api/*.api.md`, generated; CI fails when it is out of date |
| Class names, attributes and keyboard behaviour | [component-contract.md](component-contract.md) and a page for each component in [components/](components/) |
| Token names | `api/` and [design-spec.md](design-spec.md) |
| The layers a product's CSS goes round, and how to install | [integration.md](integration.md) |
