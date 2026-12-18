# 0013 — Distribution: built packages, versioned as one

**Status:** accepted, 31 October 2026

## Context

Consumers depended on sibling paths with `link:`, and packages exported TypeScript source, so a
consumer needed the monorepo and `transpilePackages`. `@assurance-forge/datum-react` had no client boundary, so a
Next.js server component could not import it. Surveyed consumers: Simulation Studio (Vite 6) and
the Translation Lab (Next.js 15) are ESM with bundler resolution; the geodata viewer has no
installer and no build step.

## Decision

1. **Packed packages export built JavaScript and declarations.** Inside the workspace, packages
   still export source, so the workbench has no build step and edits appear at once.
   `publishConfig.exports` swaps in `pkg/` at pack time. Source exports were rejected for consumers:
   they tie a product's build to DATUM's TypeScript version and need a per-framework transpile
   setting. `pkg/` is built from committed sources and is not committed. `dist/` is, as before,
   because consumers without a build step read it directly.
2. **`"use client"` is on the whole React bundle.** Every component holds state or effects, so the
   entry is one client boundary, and a server component can import from it without a wrapper. The
   cost is that nothing in `@assurance-forge/datum-react` renders as a pure server component. `QuantityRow` could,
   and a consumer who needs that can use `.datum-quantity` markup with `@assurance-forge/datum-quantity`.
3. **ESM only.** All three consumers are ESM, and the bundles are ES modules.
4. **Versions move in lockstep.** All the packages (five when this was decided, six since `datum-fonts`,
   [0020](0020-fonts.md)), the plugin and the workbench share one version.
   They are one contract: a CSS change and a React change are the same release, and a product should
   never have to find a compatible set. `release:pack` refuses a mismatch.
5. **Semantic versioning, on the contract.** Before 1.0 a minor version may break, and the changelog
   says how to migrate. Breaking means changed markup, class names, attributes, component props or
   token names that a consumer can see; a visual change that keeps the contract is a patch or minor.
   `-rc.N` is a candidate for review. *Amended 14 December 2026: there are no more candidates after
   0.4.0-rc.14. A fix or an addition is the next 0.4.x, and a major change is 0.5.0.*
6. **A manifest ties a release together:** the commit, the tarballs' hashes, generated assets'
   hashes and a hash of the plugin contract. `release:pack` refuses a dirty tree, because a manifest
   that names a commit must describe that commit.
7. **Packages stay `private`.** `pnpm pack` works, and an accidental `publish` cannot. Publication is
   a later decision, about a registry, and out of scope here. *Amended by
   [0035](0035-npm-scope.md): the packages are public on npm as `@assurance-forge/datum-*`,
   published only by CI from a tag.*
8. **Verification is a real consumer.** `release:verify` installs the tarballs outside the repository
   in three setups and fails if anything resolves into the monorepo.

## Consequences

- A tarball's own dependencies name versions that no registry has. npm resolves them from the
  top-level tarballs. pnpm needs `pnpm.overrides` for all five (`integration.md`).
- `@assurance-forge/datum-charts` has a dependency on `@assurance-forge/datum-quantity` for its types, though its bundle
  inlines the code, so `datum-charts.js` stays free of imports.
- The tarballs are local artifacts. Until a registry exists, a consumer vendors them. (Since
  [0035](0035-npm-scope.md), a consumer installs a published version from npm.)
- Baselines for visual comparison are per platform, and were captured on Windows, so CI's browser job
  runs on Windows. Docker was not running here, so Linux baselines do not exist yet.
