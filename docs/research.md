# Research notes — similar projects and tooling

Gathered 30 October 2026. Marketing roundups were discarded; the sources below are the
ones used. Several web results came from vendors with a stake in the answer (noted).

## Design systems for dense, professional tools

- **Blueprint** (Palantir): React toolkit "optimized for building complex, data-dense web
  interfaces for desktop applications", Sass-based, Apache 2.0, explicitly not mobile-first.
  This is the closest prior art to DATUM's audience. Its separate `@blueprintjs/table`
  package shows that dense data grids deserve their own component rather than a styled
  `<table>`. DATUM differs from Blueprint in choosing framework-agnostic CSS, because the
  geodata viewer is not React. https://github.com/palantir/blueprint
- **Carbon** (IBM): ships the same system for React, Angular, Vue, Svelte and Web
  Components, and is the starter's reference for coordinated geometry (2x grid). It shows
  that a multi-framework system is feasible, but expensive to maintain. DATUM keeps one
  styling layer and one framework wrapper instead.
- **Fluent UI** (Microsoft): desktop-first enterprise component set. A useful reference for
  density modes.

## Headless behaviour libraries

These provide accessible keyboard and ARIA behaviour without styles, for later overlays
(menus, combobox, dialog, popover).

| Library | Notes | Fit |
| --- | --- | --- |
| **Base UI** | From the Radix / Floating UI / MUI authors. Stable v1, ~37 components, React-only. shadcn/ui's default since July 2026. | Good, smaller surface |
| **React Aria Components** (Adobe) | Broadest coverage (50+ incl. date and colour pickers); strongest i18n and screen-reader support. Hook API binds to your own DOM. | Best for an engineering tool with dates, numbers, and Japanese |
| **Ark UI** (Zag state machines) | Same components for React, Vue, Solid, Svelte. | Only matters if a non-React web product appears |

Sources: comparison articles by Untitled UI (a vendor that sells a React Aria product,
so read with care), DesignRevision and PkgPulse (2026). Verify coverage on each project's
own site before deciding — see `decisions/0003-headless-library-deferred.md`.

## Component workshop tools

- **Storybook 10** (released 28 Oct 2025): ESM-only, broadest add-on ecosystem (a11y,
  visual testing).
- **Ladle**: lightweight React-only, largely Storybook-story compatible, much faster to start
  (its own benchmarks). Simulation Studio already uses it for two stories.
- **Histoire**: Vite-based, strongest for Vue and Svelte.

DATUM uses a purpose-built Vite workbench instead (see
`decisions/0002-custom-workbench.md`). Its pages are plain TSX, so moving to Storybook or
Ladle later stays cheap.

## Tokens

- **Design Tokens Format Module 2025.10** (W3C Community Group; first stable version Oct
  2025). DATUM's sources follow its typed-value and alias shapes.
  https://www.designtokens.org/tr/2025.10/format/
- **Style Dictionary** and **Terrazzo** both read DTCG directly. Neither turned up a C++ or
  ImGui target, so DATUM keeps the starter's small, validated Python generator and adds the
  TS and ImGui emitters to it. Revisit if the token set outgrows it.
- **Dear ImGui** theming is a single `ImGuiStyle` struct (`Colors[]` plus rounding, padding
  and borders). No token-to-ImGui generator exists, so DATUM emits one. Community themes:
  https://github.com/GraphicsProgramming/dear-imgui-styles

## Agents

Claude Code plugins bundle subagents and skills. A repository with
`.claude-plugin/marketplace.json` is a marketplace that other projects install from. Plugin
agents support `name, description, model, tools, disallowedTools, skills, memory, color`
and others. They ignore `hooks`, `mcpServers` and `permissionMode`. `${CLAUDE_PLUGIN_ROOT}`
is substituted in agent text, which is how the agents find the contract.
https://code.claude.com/docs/en/plugins
